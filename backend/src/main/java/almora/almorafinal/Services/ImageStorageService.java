package almora.almorafinal.Services;

import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.StorageException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
public class ImageStorageService {

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private static final String PROVIDER_CLOUDINARY = "cloudinary";

    private final String provider;
    private final String endpoint;
    private final String accessKey;
    private final String secretKey;
    private final String bucket;
    private final String publicUrl;
    private final String region;
    private final String cloudName;
    private final String cloudinaryApiKey;
    private final String cloudinaryApiSecret;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Autowired
    public ImageStorageService(
            @Value("${app.storage.provider:s3}") String provider,
            @Value("${app.storage.s3.endpoint:}") String endpoint,
            @Value("${app.storage.s3.access-key:}") String accessKey,
            @Value("${app.storage.s3.secret-key:}") String secretKey,
            @Value("${app.storage.s3.bucket:almora-products}") String bucket,
            @Value("${app.storage.s3.public-url:}") String publicUrl,
            @Value("${app.storage.s3.region:us-east-1}") String region,
            @Value("${app.storage.cloudinary.cloud-name:}") String cloudName,
            @Value("${app.storage.cloudinary.api-key:}") String cloudinaryApiKey,
            @Value("${app.storage.cloudinary.api-secret:}") String cloudinaryApiSecret,
            ObjectMapper objectMapper) {
        this.provider = provider == null ? "" : provider.trim().toLowerCase();
        this.endpoint = trimTrailingSlash(endpoint);
        this.accessKey = accessKey;
        this.secretKey = secretKey;
        this.bucket = bucket;
        this.publicUrl = trimTrailingSlash(publicUrl);
        this.region = region;
        this.cloudName = trimTrailingSlash(cloudName);
        this.cloudinaryApiKey = cloudinaryApiKey;
        this.cloudinaryApiSecret = cloudinaryApiSecret;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
        this.injectedClient = null;
    }

    // Visible for tests: S3 path with a pre-built MinIO client.
    public ImageStorageService(String endpoint, String accessKey, String secretKey, String bucket,
                       String publicUrl, String region, MinioClient client) {
        this.provider = "s3";
        this.endpoint = trimTrailingSlash(endpoint);
        this.accessKey = accessKey;
        this.secretKey = secretKey;
        this.bucket = bucket;
        this.publicUrl = trimTrailingSlash(publicUrl);
        this.region = region;
        this.cloudName = "";
        this.cloudinaryApiKey = "";
        this.cloudinaryApiSecret = "";
        this.objectMapper = new ObjectMapper();
        this.httpClient = HttpClient.newHttpClient();
        this.injectedClient = client;
    }

    // Visible for tests: Cloudinary path with a mock HTTP client.
    public ImageStorageService(String cloudName, String apiKey, String apiSecret, HttpClient httpClient) {
        this.provider = PROVIDER_CLOUDINARY;
        this.endpoint = "";
        this.accessKey = "";
        this.secretKey = "";
        this.bucket = "";
        this.publicUrl = "";
        this.region = "";
        this.cloudName = trimTrailingSlash(cloudName);
        this.cloudinaryApiKey = apiKey;
        this.cloudinaryApiSecret = apiSecret;
        this.objectMapper = new ObjectMapper();
        this.httpClient = httpClient;
        this.injectedClient = null;
    }

    private MinioClient injectedClient;

    private boolean isCloudinary() {
        return PROVIDER_CLOUDINARY.equals(provider);
    }

    private boolean isConfigured() {
        if (isCloudinary()) {
            return cloudName != null && !cloudName.isBlank()
                    && cloudinaryApiKey != null && !cloudinaryApiKey.isBlank()
                    && cloudinaryApiSecret != null && !cloudinaryApiSecret.isBlank();
        }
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
        String uuid = UUID.randomUUID().toString();
        String url = isCloudinary()
                ? uploadToCloudinary(bytes, contentType, ext, uuid)
                : uploadToS3(bytes, contentType, ext, uuid);
        Map<String, String> result = new LinkedHashMap<>();
        result.put("url", url);
        return result;
    }

    private String uploadToS3(byte[] bytes, String contentType, String ext, String uuid) {
        String key = "products/" + uuid + "." + ext;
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
        return buildUrl(key);
    }

    private String uploadToCloudinary(byte[] bytes, String contentType, String ext, String uuid) {
        String publicId = "almora-products/products/" + uuid;
        long timestamp = Instant.now().getEpochSecond();
        String signature = cloudinarySignature(publicId, timestamp);
        String boundary = "----AlmoraBoundary" + UUID.randomUUID();
        byte[] body = buildCloudinaryBody(boundary, publicId, timestamp, signature,
                uuid + "." + ext, contentType, bytes);
        HttpRequest request = HttpRequest.newBuilder(URI.create(
                        "https://api.cloudinary.com/v1_1/" + cloudName + "/image/upload"))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                .build();
        HttpResponse<String> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new StorageException("Failed to upload image", e);
        } catch (Exception e) {
            throw new StorageException("Failed to upload image", e);
        }
        if (response.statusCode() != 200) {
            log.warn("Cloudinary upload failed with status {}", response.statusCode());
            throw new StorageException("Failed to upload image");
        }
        try {
            JsonNode root = objectMapper.readTree(response.body());
            String url = root.path("secure_url").asText("");
            if (url.isBlank()) {
                throw new StorageException("Failed to upload image");
            }
            return url;
        } catch (StorageException e) {
            throw e;
        } catch (Exception e) {
            throw new StorageException("Failed to upload image", e);
        }
    }

    private String cloudinarySignature(String publicId, long timestamp) {
        String toSign = "public_id=" + publicId + "&timestamp=" + timestamp + cloudinaryApiSecret;
        try {
            MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
            byte[] digest = sha1.digest(toSign.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new StorageException("Failed to sign upload request", e);
        }
    }

    private byte[] buildCloudinaryBody(String boundary, String publicId, long timestamp,
                                       String signature, String filename, String contentType, byte[] bytes) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        writeField(out, boundary, "api_key", cloudinaryApiKey);
        writeField(out, boundary, "timestamp", String.valueOf(timestamp));
        writeField(out, boundary, "public_id", publicId);
        writeField(out, boundary, "signature", signature);
        writeText(out, "--" + boundary + "\r\n");
        writeText(out, "Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\n");
        writeText(out, "Content-Type: " + contentType + "\r\n\r\n");
        out.writeBytes(bytes);
        writeText(out, "\r\n--" + boundary + "--\r\n");
        return out.toByteArray();
    }

    private void writeField(ByteArrayOutputStream out, String boundary, String name, String value) {
        writeText(out, "--" + boundary + "\r\n");
        writeText(out, "Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n");
        writeText(out, value + "\r\n");
    }

    private void writeText(ByteArrayOutputStream out, String text) {
        out.writeBytes(text.getBytes(StandardCharsets.UTF_8));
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
