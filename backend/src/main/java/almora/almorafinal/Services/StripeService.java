package almora.almorafinal.Services;

import almora.almorafinal.common.exception.BadRequestException;
import com.stripe.Stripe;
import com.stripe.exception.StripeException;
import com.stripe.model.PaymentIntent;
import com.stripe.param.PaymentIntentCreateParams;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
public class StripeService {

    @Value("${stripe.secret.key:}")
    private String secretKey;

    @PostConstruct
    public void init() {
        if (secretKey != null && !secretKey.isBlank()) {
            Stripe.apiKey = secretKey;
            log.info("Stripe initialized successfully");
        } else {
            log.warn("Stripe secret key is not configured");
        }
    }

    private void ensureConfigured() {
        if (secretKey == null || secretKey.isBlank()) {
            throw new BadRequestException("Stripe payment service is not configured");
        }
        Stripe.apiKey = secretKey;
    }

    public Map<String, Object> createPaymentIntent(Double amount, String currency) throws StripeException {
        if (amount == null || amount <= 0) {
            throw new BadRequestException("Payment amount must be greater than zero");
        }
        ensureConfigured();

        String normalizedCurrency = (currency != null && !currency.isBlank())
                ? currency.trim().toLowerCase()
                : "inr";
        long amountInSmallestUnit = Math.round(amount * 100);

        PaymentIntentCreateParams params = PaymentIntentCreateParams.builder()
                .setAmount(amountInSmallestUnit)
                .setCurrency(normalizedCurrency)
                .setAutomaticPaymentMethods(
                        PaymentIntentCreateParams.AutomaticPaymentMethods.builder()
                                .setEnabled(true)
                                .build())
                .build();

        PaymentIntent paymentIntent = PaymentIntent.create(params);

        Map<String, Object> response = new HashMap<>();
        response.put("clientSecret", paymentIntent.getClientSecret());
        response.put("paymentIntentId", paymentIntent.getId());
        return response;
    }

    public PaymentIntent verifyPayment(String paymentIntentId) throws StripeException {
        if (paymentIntentId == null || paymentIntentId.isBlank()) {
            throw new BadRequestException("PaymentIntent ID is required");
        }
        ensureConfigured();
        return PaymentIntent.retrieve(paymentIntentId.trim());
    }
}
