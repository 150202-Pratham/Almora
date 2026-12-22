package almora.almorafinal.Services;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;
    private final TemplateEngine templateEngine;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    public void sendOrderConfirmation(String toEmail, String orderId, double totalAmount) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(toEmail);
            message.setSubject("Order Confirmation - Almora Fashion Store");
            message.setText("Dear Customer,\n\nYour order with ID: " + orderId +
                    " has been successfully placed.\nTotal Amount: ₹" + totalAmount +
                    "\n\nThank you for shopping with us!\n\nTeam Almora Fashion");
            mailSender.send(message);
        } catch (MailException e) {
            log.warn("Failed to send order confirmation email to {}: {}", toEmail, e.getMessage());
        }
    }

    public void sendEmail(String toEmail, String subject, String body) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(toEmail);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
        } catch (MailException e) {
            log.warn("Failed to send email to {}: {}", toEmail, e.getMessage());
        }
    }

    public void sendVerificationEmail(String toEmail, String token) {
        try {
            String verifyUrl = frontendUrl + "/email-confirmation?token=" + token;

            Context context = new Context();
            context.setVariable("verifyUrl", verifyUrl);
            String htmlContent = templateEngine.process("verify-email", context);

            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");

            helper.setTo(toEmail);
            helper.setSubject("Verify your Almora account");
            helper.setText(htmlContent, true);

            ClassPathResource logo = new ClassPathResource("static/images/almora-logo.png");
            if (logo.exists()) {
                helper.addInline("almoraLogo", logo);
            }

            mailSender.send(mimeMessage);
            log.info("Verification email sent to {}", toEmail);
        } catch (MessagingException | MailException e) {
            log.warn("Failed to send verification email to {}: {}", toEmail, e.getMessage());
        }
    }
}
