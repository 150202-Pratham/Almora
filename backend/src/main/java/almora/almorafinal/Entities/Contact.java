package almora.almorafinal.Entities;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "contacts")
@Getter
@Setter
@AllArgsConstructor
public class Contact {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @jakarta.validation.constraints.NotBlank(message = "Name is required")
    private String name;

    @jakarta.validation.constraints.Email(message = "Invalid email format")
    @jakarta.validation.constraints.NotBlank(message = "Email is required")
    private String email;

    private String phone;

    @jakarta.validation.constraints.NotBlank(message = "Subject is required")
    private String subject;

    @jakarta.validation.constraints.NotBlank(message = "Message is required")
    @Column(length = 2000)
    private String message;

    private String status;
    private LocalDateTime createdAt;

    public Contact() {
        this.createdAt = LocalDateTime.now();
        this.status = "new";
    }


}