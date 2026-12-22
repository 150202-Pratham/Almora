package almora.almorafinal.Controller;

import almora.almorafinal.Config.JwtService;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;
    private final JwtService jwtService;

    public record LoginRequest(
            @Email(message = "Invalid email format") @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password
    ) {}

    public record ResetPasswordRequest(
            @Email(message = "Invalid email format") @NotBlank(message = "Email is required") String email
    ) {}

    public AuthController(UserService userService, JwtService jwtService) {
        this.userService = userService;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req) {
        Optional<User> userOpt = userService.findByEmail(req.email());
        if (userOpt.isEmpty() || !userService.checkPassword(userOpt.get(), req.password())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "status", 401,
                            "error", "Invalid email or password",
                            "message", "Invalid email or password"
                    ));
        }

        User user = userOpt.get();
        return ResponseEntity.ok(Map.of(
                "message", "Login successful",
                "token", jwtService.generateToken(user),
                "tokenType", "Bearer",
                "user", userService.toDTO(user)
        ));
    }

    @PostMapping("/resetPassword")
    public ResponseEntity<?> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        Optional<User> userOpt = userService.findByEmail(req.email());
        if (userOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", 400,
                    "error", "Email not found",
                    "message", "Email not found"
            ));
        }

        return ResponseEntity.ok(Map.of(
                "message", "If an account exists for this email, password reset instructions will be sent.",
                "email", req.email()
        ));
    }

    @GetMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(@RequestParam String token) {
        boolean success = userService.verifyUser(token);
        if (success) {
            return ResponseEntity.ok(Map.of("message", "Email verified successfully"));
        }
        return ResponseEntity.badRequest().body(Map.of(
                "status", 400,
                "error", "Invalid or expired token",
                "message", "Invalid or expired token"
        ));
    }
}
