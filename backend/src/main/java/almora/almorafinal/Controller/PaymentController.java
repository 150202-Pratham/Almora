package almora.almorafinal.Controller;

import almora.almorafinal.Services.RazorpayService;
import almora.almorafinal.Services.StripeService;
import com.stripe.exception.StripeException;
import com.stripe.model.PaymentIntent;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
    private final RazorpayService razorpayService;

    public record CreateIntentRequest(
            @NotNull(message = "Amount is required")
            @Positive(message = "Amount must be greater than zero")
            Double amount,
            String currency
    ) {}

    public record RazorpayCreateOrderRequest(
            Long orderId,
            Double amount,
            String currency,
            String receipt
    ) {}

    public record RazorpayVerifyRequest(
            @NotBlank(message = "Razorpay order id is required") String razorpayOrderId,
            @NotBlank(message = "Razorpay payment id is required") String razorpayPaymentId,
            @NotBlank(message = "Razorpay signature is required") String razorpaySignature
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

    @PostMapping("/razorpay/create-order")
    public ResponseEntity<Map<String, Object>> createRazorpayOrder(
            @Valid @RequestBody RazorpayCreateOrderRequest request) {
        return ResponseEntity.ok(razorpayService.createOrder(
                request.orderId(), request.amount(), request.currency(), request.receipt()));
    }

    @PostMapping("/razorpay/verify-signature")
    public ResponseEntity<Map<String, Object>> verifyRazorpaySignature(
            @Valid @RequestBody RazorpayVerifyRequest request) {
        return ResponseEntity.ok(razorpayService.verifyAndMarkPaid(
                request.razorpayOrderId(), request.razorpayPaymentId(), request.razorpaySignature()));
    }

    @PostMapping("/razorpay/webhook")
    public ResponseEntity<Map<String, Object>> razorpayWebhook(
            @RequestBody String rawBody,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        return ResponseEntity.ok(razorpayService.handleWebhook(rawBody, signature));
    }
}
