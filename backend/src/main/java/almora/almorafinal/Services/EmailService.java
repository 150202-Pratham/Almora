package almora.almorafinal.Services;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Sends email through the Brevo HTTPS API. HTTPS works on hosts that block SMTP
 * ports, such as free Render web services.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private static final String BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

    private final TemplateEngine templateEngine;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${brevo.api.key:}")
    private String brevoApiKey;

    @Value("${app.mail.from:}")
    private String fromEmail;

    @Value("${app.mail.from-name:Almora Fashion Store}")
    private String fromName;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    public void sendOrderConfirmation(String toEmail, String orderId, double totalAmount) {
        String body = "Dear Customer,\n\nYour order with ID: " + orderId +
                " has been successfully placed.\nTotal Amount: ₹" + totalAmount +
                "\n\nThank you for shopping with us!\n\nTeam Almora Fashion";
        sendText(toEmail, "Order Confirmation - Almora Fashion Store", body);
    }

    public void sendEmail(String toEmail, String subject, String body) {
        sendText(toEmail, subject, body);
    }

    public void sendVerificationEmail(String toEmail, String token) {
        String verifyUrl = frontendUrl + "/email-confirmation?token=" + token;

        Context context = new Context();
        context.setVariable("verifyUrl", verifyUrl);
        String htmlContent = templateEngine.process("verify-email", context);

        sendHtml(toEmail, "Verify your Almora account", htmlContent);
    }

    private void sendText(String toEmail, String subject, String body) {
        Map<String, Object> payload = basePayload(toEmail, subject);
        payload.put("textContent", body);
        send(payload, toEmail, subject);
    }

    private void sendHtml(String toEmail, String subject, String html) {
        Map<String, Object> payload = basePayload(toEmail, subject);
        payload.put("htmlContent", html);
        send(payload, toEmail, subject);
    }

    private Map<String, Object> basePayload(String toEmail, String subject) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sender", Map.of("name", fromName, "email", fromEmail));
        payload.put("to", List.of(Map.of("email", toEmail)));
        payload.put("subject", subject);
        return payload;
    }

    private void send(Map<String, Object> payload, String toEmail, String subject) {
        if (brevoApiKey == null || brevoApiKey.isBlank() || fromEmail == null || fromEmail.isBlank()) {
            log.warn("Email not sent to {} ({}): set BREVO_API_KEY and MAIL_FROM", toEmail, subject);
            return;
        }

        try {
            String json = objectMapper.writeValueAsString(payload);
            HttpRequest request = HttpRequest.newBuilder(URI.create(BREVO_API_URL))
                    .timeout(Duration.ofSeconds(15))
                    .header("api-key", brevoApiKey)
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                log.info("Email sent to {} ({})", toEmail, subject);
            } else {
                log.warn("Brevo rejected email to {} ({}): status {} body {}",
                        toEmail, subject, response.statusCode(), response.body());
            }
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            log.warn("Failed to send email to {} ({}): {}", toEmail, subject, e.getMessage());
        }
    }
}
