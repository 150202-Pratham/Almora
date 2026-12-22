package almora.almorafinal.Services;

import almora.almorafinal.Entities.Contact;
import almora.almorafinal.Repository.ContactRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ContactService {

    private final ContactRepository contactRepository;
    private final EmailService emailService;

    @Value("${app.contact.email:support@almorafashion.com}")
    private String contactRecipientEmail;

    public Contact saveContact(Contact contact) {
        Contact saved = contactRepository.save(contact);

        String subject = "New Contact Submission - " + contact.getName();
        String body = String.format(
                "New message received:\n\nName: %s\nEmail: %s\nPhone: %s\nSubject: %s\n\nMessage:\n%s",
                contact.getName(),
                contact.getEmail(),
                contact.getPhone(),
                contact.getSubject(),
                contact.getMessage()
        );

        emailService.sendEmail(contactRecipientEmail, subject, body);
        return saved;
    }
}
