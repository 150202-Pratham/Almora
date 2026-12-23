package almora.almorafinal.Services;

import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.StorageException;
import io.minio.BucketExistsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.SetBucketPolicyArgs;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
public class ImageStorageService {

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private final String endpoint;
    private final String accessKey;
    private final String secretKey;
    private final String bucket;
    private final String publicUrl;
    private final String region;

    @Autowired
    public ImageStorageService(
            @Value("${app.storage.s3.endpoint:}") String endpoint,
            @Value("${app.storage.s3.access-key:}") String accessKey,
            @Value("${app.storage.s3.secret-key:}") String secretKey,
            @Value("${app.storage.s3.bucket:almora-products}") String bucket,
            @Value("${app.storage.s3.public-url:}") String publicUrl,
            @Value("${app.storage.s3.region:us-east-1}") String region) {
        this.endpoint = trimTrailingSlash(endpoint);
        this.accessKey = accessKey;
        this.secretKey = secretKey;
        this.bucket = bucket;
        this.publicUrl = trimTrailingSlash(publicUrl);
        this.region = region;
    }

    // Visible for tests: allow injecting a pre-built client.
    public ImageStorageService(String endpoint, String accessKey, String secretKey, String bucket,
                       String publicUrl, String region, MinioClient client) {
        this.endpoint = trimTrailingSlash(endpoint);
        this.accessKey = accessKey;
        this.secretKey = secretKey;
        this.bucket = bucket;
        this.publicUrl = trimTrailingSlash(publicUrl);
        this.region = region;
        this.injectedClient = client;
    }

    private MinioClient injectedClient;

    private boolean isConfigured() {
        return endpoint != null && !endpoint.isBlank()
                && accessKey != null && !accessKey.isBlank()
                && secretKey != null && !secretKey.isBlank()
                && bucket != null && !bucket.isBlank();
    }

    private void ensureConfigured() {
        if (!isConfigured()) {
            throw new BadRequestException("Object storage is not configured");
        }
    }

    private MinioClient client() {
        if (injectedClient != null) return injectedClient;
        ensureConfigured();
        return MinioClient.builder()
                .endpoint(endpoint)
                .credentials(accessKey, secretKey)
                .region(region)
                .build();
    }

    public Map<String, String> upload(MultipartFile file) {
        ensureConfigured();
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("File is required");
        }
        String contentType = normalizeContentType(file.getContentType());
        if (!ALLOWED_TYPES.contains(contentType)) {
            throw new BadRequestException("Only JPEG, PNG, and WebP images are allowed");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (Exception e) {
            throw new StorageException("Failed to read uploaded file", e);
        }
        if (bytes.length == 0) {
            throw new BadRequestException("File is required");
        }
        if (bytes.length > MAX_BYTES) {
            throw new BadRequestException("File size must be 5MB or less");
        }
        if (!matchesMagic(contentType, bytes)) {
            throw new BadRequestException("File content does not match its declared type");
        }

        String ext = extensionFor(contentType);
        String key = "products/" + UUID.randomUUID() + "." + ext;

        MinioClient minio = client();
        try {
            ensureBucket(minio);
            minio.putObject(PutObjectArgs.builder()
                    .bucket(bucket)
                    .object(key)
                    .stream(new ByteArrayInputStream(bytes), bytes.length, -1)
                    .contentType(contentType)
                    .build());
        } catch (BadRequestException | StorageException e) {
            throw e;
        } catch (Exception e) {
            throw new StorageException("Failed to upload image", e);
        }

        String url = buildUrl(key);
        Map<String, String> result = new LinkedHashMap<>();
        result.put("url", url);
        return result;
    }

    private void ensureBucket(MinioClient minio) {
        try {
            boolean exists = minio.bucketExists(BucketExistsArgs.builder().bucket(bucket).build());
            if (exists) return;
            minio.makeBucket(MakeBucketArgs.builder().bucket(bucket).region(region).build());
            String policy = "{\"Version\":\"2012-10-17\",\"Statement\":["
                    + "{\"Effect\":\"Allow\",\"Principal\":{\"AWS\":[\"*\"]},"
                    + "\"Action\":[\"s3:GetObject\"],\"Resource\":[\"arn:aws:s3:::" + bucket + "/*\"]}]}";
            minio.setBucketPolicy(SetBucketPolicyArgs.builder().bucket(bucket).config(policy).build());
        } catch (Exception e) {
            throw new StorageException("Failed to prepare storage bucket", e);
        }
    }

    private String buildUrl(String key) {
        if (publicUrl != null && !publicUrl.isBlank()) {
            return publicUrl + "/" + key;
        }
        return endpoint + "/" + bucket + "/" + key;
    }

    private String normalizeContentType(String contentType) {
        if (contentType == null) return "";
        contentType = contentType.trim().toLowerCase();
        if (contentType.equals("image/jpg")) return "image/jpeg";
        return contentType;
    }

    private String extensionFor(String contentType) {
        if ("image/png".equals(contentType)) return "png";
        if ("image/webp".equals(contentType)) return "webp";
        return "jpg";
    }

    private boolean matchesMagic(String contentType, byte[] bytes) {
        if (bytes.length < 12) return false;
        if ("image/jpeg".equals(contentType)) {
            return (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
        }
        if ("image/png".equals(contentType)) {
            return bytes[0] == (byte) 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
                    && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A;
        }
        if ("image/webp".equals(contentType)) {
            return bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                    && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
        }
        return false;
    }

    private static String trimTrailingSlash(String value) {
        if (value == null) return "";
        String v = value.trim();
        while (v.endsWith("/")) v = v.substring(0, v.length() - 1);
        return v;
    }
}
