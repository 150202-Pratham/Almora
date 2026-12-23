package almora.almorafinal;

import almora.almorafinal.Services.ImageStorageService;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.StorageException;
import io.minio.MinioClient;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ImageStorageServiceTest {

    private static final String ENDPOINT = "http://localhost:9000";
    private static final String BUCKET = "almora-products";
    private static final String PUBLIC_URL = "http://localhost:9000/almora-products";

    private ImageStorageService unconfigured() {
        return new ImageStorageService("", "key", "secret", BUCKET, "", "us-east-1");
    }

    @Test
    void unconfiguredStorageThrowsBadRequest() {
        ImageStorageService service = unconfigured();
        MockMultipartFile file = new MockMultipartFile("file", "a.png", "image/png",
                pngBytes());
        assertThrows(BadRequestException.class, () -> service.upload(file));
    }

    @Test
    void emptyFileThrowsBadRequest() {
        ImageStorageService service = configuredWith(null);
        MockMultipartFile file = new MockMultipartFile("file", "a.png", "image/png", new byte[0]);
        assertThrows(BadRequestException.class, () -> service.upload(file));
    }

    @Test
    void badContentTypeThrowsBadRequest() {
        ImageStorageService service = configuredWith(null);
        MockMultipartFile file = new MockMultipartFile("file", "a.txt", "text/plain", "hello".getBytes(StandardCharsets.UTF_8));
        assertThrows(BadRequestException.class, () -> service.upload(file));
    }

    @Test
    void spoofedContentThrowsBadRequest() {
        ImageStorageService service = configuredWith(null);
        MockMultipartFile file = new MockMultipartFile("file", "a.png", "image/png", "not-a-png".getBytes(StandardCharsets.UTF_8));
        assertThrows(BadRequestException.class, () -> service.upload(file));
    }

    @Test
    void tooLargeThrowsBadRequest() {
        ImageStorageService service = configuredWith(null);
        byte[] big = new byte[5 * 1024 * 1024 + 1];
        // make it look like a png header
        big[0] = (byte) 0x89; big[1] = 0x50; big[2] = 0x4E; big[3] = 0x47;
        MockMultipartFile file = new MockMultipartFile("file", "a.png", "image/png", big);
        assertThrows(BadRequestException.class, () -> service.upload(file));
    }

    @Test
    void storageFailureThrowsStorageException() throws Exception {
        MinioClient client = mock(MinioClient.class);
        when(client.bucketExists(any())).thenReturn(true);
        when(client.putObject(any())).thenThrow(new RuntimeException("boom"));
        ImageStorageService service = configuredWith(client);
        MockMultipartFile file = new MockMultipartFile("file", "a.png", "image/png", pngBytes());
        assertThrows(StorageException.class, () -> service.upload(file));
    }

    @Test
    void successReturnsPublicUrl() throws Exception {
        MinioClient client = mock(MinioClient.class);
        when(client.bucketExists(any())).thenReturn(true);
        ImageStorageService service = configuredWith(client);
        MockMultipartFile file = new MockMultipartFile("file", "a.png", "image/png", pngBytes());
        var result = service.upload(file);
        assertTrue(result.get("url").startsWith(PUBLIC_URL + "/products/"));
        assertTrue(result.get("url").endsWith(".png"));
    }

    private ImageStorageService configuredWith(MinioClient client) {
        return new ImageStorageService(ENDPOINT, "key", "secret", BUCKET, PUBLIC_URL, "us-east-1", client);
    }

    private byte[] pngBytes() {
        // minimal PNG signature
        return new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};
    }
}
