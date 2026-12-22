package almora.almorafinal;

import almora.almorafinal.Entities.User;
import almora.almorafinal.Entities.VerificationToken;
import almora.almorafinal.Repository.UserRepository;
import almora.almorafinal.Repository.VerificationTokenRepository;
import almora.almorafinal.Services.EmailService;
import almora.almorafinal.Services.UserService;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ConflictException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private EmailService emailService;
    @Mock
    private VerificationTokenRepository tokenRepository;

    private PasswordEncoder passwordEncoder;
    private UserService userService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        userService = new UserService(userRepository, passwordEncoder, emailService, tokenRepository);
    }

    @Test
    void registerSavesVerificationTokenAndSendsEmail() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });

        User created = userService.registerUser("Alice", "alice@example.com", "secret123");

        assertEquals(10L, created.getId());
        assertTrue(passwordEncoder.matches("secret123", created.getPassword()));

        ArgumentCaptor<VerificationToken> tokenCaptor = ArgumentCaptor.forClass(VerificationToken.class);
        verify(tokenRepository).save(tokenCaptor.capture());
        VerificationToken savedToken = tokenCaptor.getValue();
        assertNotNull(savedToken.getToken());
        assertFalse(savedToken.isExpired());
        verify(emailService).sendVerificationEmail(eq("alice@example.com"), eq(savedToken.getToken()));
    }

    @Test
    void registerDuplicateEmailThrowsConflict() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(true);
        assertThrows(ConflictException.class,
                () -> userService.registerUser("Alice", "alice@example.com", "secret123"));
    }

    @Test
    void verifyUserMarksVerifiedAndDeletesToken() {
        User user = new User("Alice", "alice@example.com", "hashed");
        VerificationToken token = new VerificationToken("tok-123", user, LocalDateTime.now().plusHours(1));
        when(tokenRepository.findByToken("tok-123")).thenReturn(Optional.of(token));

        assertTrue(userService.verifyUser("tok-123"));
        assertTrue(user.isVerified());
        verify(userRepository).save(user);
        verify(tokenRepository).delete(token);
    }

    @Test
    void verifyUserExpiredTokenReturnsFalse() {
        User user = new User("Alice", "alice@example.com", "hashed");
        VerificationToken token = new VerificationToken("expired-tok", user, LocalDateTime.now().minusMinutes(5));
        when(tokenRepository.findByToken("expired-tok")).thenReturn(Optional.of(token));

        assertFalse(userService.verifyUser("expired-tok"));
        assertFalse(user.isVerified());
        verify(tokenRepository).delete(token);
    }

    @Test
    void updatePasswordRejectsWrongCurrentPassword() {
        User user = new User("Alice", "alice@example.com", passwordEncoder.encode("correct123"));
        user.setId(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        assertThrows(BadRequestException.class,
                () -> userService.updatePassword(1L, "wrong123", "newpass123"));
    }
}
