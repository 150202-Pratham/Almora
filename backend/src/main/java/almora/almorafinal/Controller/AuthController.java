package almora.almorafinal.Controller;

import almora.almorafinal.Config.JwtService;
import almora.almorafinal.Config.LoginRateLimiter;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.UserService;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.UnauthorizedException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;
    private final JwtService jwtService;
    private final LoginRateLimiter loginRateLimiter;

    public record LoginRequest(
            @Email(message = "Invalid email format") @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password
    ) {}

    public record ResetPasswordRequest(
            @Email(message = "Invalid email format") @NotBlank(message = "Email is required") String email
    ) {}

    public AuthController(UserService userService, JwtService jwtService, LoginRateLimiter loginRateLimiter) {
        this.userService = userService;
        this.jwtService = jwtService;
        this.loginRateLimiter = loginRateLimiter;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest req,
                                                     HttpServletRequest httpRequest) {
        String rateLimitKey = httpRequest.getRemoteAddr() + "|" + req.email().trim().toLowerCase();
        loginRateLimiter.checkAllowed(rateLimitKey);

        Optional<User> userOpt = userService.findByEmail(req.email());
        if (userOpt.isEmpty() || !userService.checkPassword(userOpt.get(), req.password())) {
            throw new UnauthorizedException("Invalid email or password");
        }

        loginRateLimiter.reset(rateLimitKey);
        User user = userOpt.get();
        return ResponseEntity.ok(Map.of(
                "message", "Login successful",
                "token", jwtService.generateToken(user),
                "tokenType", "Bearer",
                "user", userService.toDTO(user)
        ));
    }

    @PostMapping("/resetPassword")
    public ResponseEntity<Map<String, Object>> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        Optional<User> userOpt = userService.findByEmail(req.email());
        if (userOpt.isEmpty()) {
            throw new BadRequestException("Email not found");
        }

        return ResponseEntity.ok(Map.of(
                "message", "If an account exists for this email, password reset instructions will be sent.",
                "email", req.email()
        ));
    }

    @GetMapping("/verify-email")
    public ResponseEntity<Map<String, Object>> verifyEmail(@RequestParam String token) {
        boolean success = userService.verifyUser(token);
        if (!success) {
            throw new BadRequestException("Invalid or expired token");
        }
        return ResponseEntity.ok(Map.of("message", "Email verified successfully"));
    }
}
