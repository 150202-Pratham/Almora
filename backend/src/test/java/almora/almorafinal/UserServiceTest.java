package almora.almorafinal;

import almora.almorafinal.Entities.User;
import almora.almorafinal.Repository.UserRepository;
import almora.almorafinal.Services.UserService;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ConflictException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    private PasswordEncoder passwordEncoder;
    private UserService userService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        userService = new UserService(userRepository, passwordEncoder);
    }

    @Test
    void registerSavesUserWithoutSendingEmail() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });

        User created = userService.registerUser("Alice", "alice@example.com", "secret123");

        assertEquals(10L, created.getId());
        assertTrue(passwordEncoder.matches("secret123", created.getPassword()));
        verify(userRepository).save(any(User.class));
        verify(userRepository, never()).delete(any(User.class));
    }

    @Test
    void registerDuplicateEmailThrowsConflict() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(true);
        assertThrows(ConflictException.class,
                () -> userService.registerUser("Alice", "alice@example.com", "secret123"));
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void updatePasswordRejectsWrongCurrentPassword() {
        User user = new User("Alice", "alice@example.com", passwordEncoder.encode("correct123"));
        user.setId(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        assertThrows(BadRequestException.class,
                () -> userService.updatePassword(1L, "wrong123", "newpass123"));
        verify(userRepository, never()).save(any(User.class));
    }
}
