package almora.almorafinal.Controller;

import almora.almorafinal.Services.StripeService;
import com.stripe.exception.StripeException;
import com.stripe.model.PaymentIntent;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/payment")
@RequiredArgsConstructor
public class PaymentController {

    private final StripeService stripeService;

    public record CreateIntentRequest(
            @NotNull(message = "Amount is required")
            @Positive(message = "Amount must be greater than zero")
            Double amount,
            String currency
    ) {}

    @PostMapping("/create-intent")
    public ResponseEntity<Map<String, Object>> createPaymentIntent(@Valid @RequestBody CreateIntentRequest request)
            throws StripeException {
        Map<String, Object> response = stripeService.createPaymentIntent(request.amount(), request.currency());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/verify/{paymentIntentId}")
    public ResponseEntity<Map<String, Object>> verifyPayment(@PathVariable String paymentIntentId)
            throws StripeException {
        PaymentIntent intent = stripeService.verifyPayment(paymentIntentId);
        return ResponseEntity.ok(Map.of(
                "id", intent.getId(),
                "status", intent.getStatus(),
                "amount", intent.getAmount() / 100.0
        ));
    }
}
