package almora.almorafinal.Services;

import almora.almorafinal.DTO.UserDTO;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Repository.UserRepository;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ConflictException;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public User registerUser(String name, String email, String rawPassword) {
        String normalizedEmail = email.trim();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException("Email already in use");
        }

        String hashed = passwordEncoder.encode(rawPassword);
        User user = new User(name.trim(), normalizedEmail, hashed);
        return userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public Optional<User> findByEmail(String email) {
        if (email == null || email.isBlank()) {
            return Optional.empty();
        }
        return userRepository.findByEmail(email.trim());
    }

    public boolean checkPassword(User user, String rawPassword) {
        return passwordEncoder.matches(rawPassword, user.getPassword());
    }

    public UserDTO updateUserDetails(Long userId, String name, String email, String phoneNumber, String rawPassword) {
        User existingUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + userId));

        if (name != null && !name.isBlank()) {
            existingUser.setName(name.trim());
        }

        if (email != null && !email.isBlank()) {
            String trimmedEmail = email.trim();
            if (!trimmedEmail.equalsIgnoreCase(existingUser.getEmail()) && userRepository.existsByEmail(trimmedEmail)) {
                throw new ConflictException("Email already in use");
            }
            existingUser.setEmail(trimmedEmail);
        }

        if (phoneNumber != null && !phoneNumber.isBlank()) {
            existingUser.setPhoneNumber(phoneNumber.trim());
        }

        if (rawPassword != null && !rawPassword.isBlank()) {
            existingUser.setPassword(passwordEncoder.encode(rawPassword));
        }

        User saved = userRepository.save(existingUser);
        return toDTO(saved);
    }

    public void updatePassword(Long userId, String currentPassword, String newPassword) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + userId));

        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new BadRequestException("New password must be at least 6 characters");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public List<UserDTO> getAllUsers() {
        return userRepository.findAll(Sort.by(Sort.Direction.ASC, "id"))
                .stream()
                .map(this::toDTO)
                .toList();
    }

    public UserDTO updateUserRole(Long userId, User.Role newRole, String actingAdminEmail) {
        if (newRole == null) {
            throw new BadRequestException("Role is required");
        }
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + userId));
        if (newRole != User.Role.ADMIN
                && target.getEmail() != null
                && target.getEmail().equalsIgnoreCase(actingAdminEmail)) {
            throw new BadRequestException("You cannot remove your own admin role");
        }
        target.setRole(newRole);
        return toDTO(userRepository.save(target));
    }

    public UserDTO toDTO(User user) {
        return UserDTO.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .phoneNumber(user.getPhoneNumber())
                .verified(user.isVerified())
                .role(user.getRole() != null ? user.getRole().name() : User.Role.USER.name())
                .createdAt(user.getCreatedAt())
                .build();
    }
}
