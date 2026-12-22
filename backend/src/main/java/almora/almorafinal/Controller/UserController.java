package almora.almorafinal.Controller;

import almora.almorafinal.DTO.UserDTO;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.UserService;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import almora.almorafinal.common.validation.Emails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public record RegisterRequest(
            @NotBlank(message = "Name is required") String name,
            @Email(message = "Invalid email format") @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") @Size(min = 6, message = "Password must be at least 6 characters") String password
    ) {}

    public record UpdateProfileRequest(
            String name,
            @Email(message = "Invalid email format") String email,
            String phone,
            String password
    ) {}

    public record UpdatePasswordRequest(
            @NotBlank(message = "Current password is required") String currentPassword,
            @NotBlank(message = "New password is required") @Size(min = 6, message = "New password must be at least 6 characters") String newPassword
    ) {}

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/register")
    public ResponseEntity<UserDTO> register(@Valid @RequestBody RegisterRequest req) {
        User created = userService.registerUser(req.name(), req.email(), req.password());
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.toDTO(created));
    }

    @GetMapping("/byEmail")
    public ResponseEntity<UserDTO> getByEmail(@RequestParam String email) {
        String requested = Emails.requireValid(email);
        User user = userService.findByEmail(requested)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + requested));
        return ResponseEntity.ok(userService.toDTO(user));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserDTO> updateUserProfile(@PathVariable Long id,
                                                     @Valid @RequestBody UpdateProfileRequest req) {
        UserDTO updated = userService.updateUserDetails(id, req.name(), req.email(), req.phone(), req.password());
        return ResponseEntity.ok(updated);
    }

    @PutMapping("/{id}/password")
    public ResponseEntity<Map<String, String>> updatePassword(@PathVariable Long id,
                                                              @Valid @RequestBody UpdatePasswordRequest req) {
        userService.updatePassword(id, req.currentPassword(), req.newPassword());
        return ResponseEntity.ok(Map.of("message", "Password updated successfully"));
    }
}
