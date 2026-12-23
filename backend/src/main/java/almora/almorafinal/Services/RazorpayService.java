package almora.almorafinal.Services;

import almora.almorafinal.DTO.OrderDTO;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Service
public class RazorpayService {

    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;
    private final OrderService orderService;
    private final ObjectMapper objectMapper;

    public RazorpayService(
            @Value("${razorpay.key.id:}") String keyId,
            @Value("${razorpay.key.secret:}") String keySecret,
            @Value("${razorpay.webhook.secret:}") String webhookSecret,
            OrderService orderService,
            ObjectMapper objectMapper) {
        this.keyId = keyId;
        this.keySecret = keySecret;
        this.webhookSecret = webhookSecret;
        this.orderService = orderService;
        this.objectMapper = objectMapper;
    }

    private void ensureConfigured() {
        if (keyId == null || keyId.isBlank() || keySecret == null || keySecret.isBlank()) {
            throw new BadRequestException("Razorpay keys are not configured");
        }
    }

    private void ensureWebhookConfigured() {
        if (webhookSecret == null || webhookSecret.isBlank()) {
            throw new BadRequestException("Razorpay webhook secret is not configured");
        }
    }

    /**
     * Creates a Razorpay order in paise. If orderId is given, the amount comes from that local
     * PENDING order and the Razorpay order id is saved on it. Without orderId it is a standalone
     * test order for the given amount.
     */
    public Map<String, Object> createOrder(Long orderId, Double amount, String currency, String receipt) {
        ensureConfigured();

        double payableAmount;
        String finalReceipt;
        if (orderId != null) {
            OrderDTO order = orderService.getPayableOrder(orderId);
            if (order.getTotalAmount() <= 0) {
                throw new BadRequestException("Order amount must be greater than zero");
            }
            payableAmount = order.getTotalAmount();
            finalReceipt = (receipt != null && !receipt.isBlank()) ? receipt.trim() : "order_" + orderId;
        } else {
            if (amount == null || amount <= 0) {
                throw new BadRequestException("Payment amount must be greater than zero");
            }
            payableAmount = amount;
            finalReceipt = (receipt != null && !receipt.isBlank())
                    ? receipt.trim()
                    : "receipt_" + System.currentTimeMillis();
        }

        String normalizedCurrency = (currency != null && !currency.isBlank())
                ? currency.trim().toUpperCase()
                : "INR";
        if (!"INR".equals(normalizedCurrency)) {
            throw new BadRequestException("Only INR is supported");
        }
        long amountPaise = Math.round(payableAmount * 100);

        try {
            RazorpayClient client = new RazorpayClient(keyId, keySecret);
            JSONObject orderRequest = new JSONObject();
            orderRequest.put("amount", amountPaise);
            orderRequest.put("currency", normalizedCurrency);
            orderRequest.put("receipt", finalReceipt);

            com.razorpay.Order created = client.orders.create(orderRequest);
            String razorpayOrderId = String.valueOf(created.get("id"));

            if (orderId != null) {
                orderService.linkRazorpayOrder(orderId, razorpayOrderId);
            }

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("razorpayOrderId", razorpayOrderId);
            response.put("keyId", keyId);
            response.put("orderId", orderId);
            response.put("amount", payableAmount);
            response.put("amountPaise", amountPaise);
            response.put("currency", normalizedCurrency);
            response.put("receipt", finalReceipt);
            response.put("status", String.valueOf(created.get("status")));
            return response;
        } catch (RazorpayException e) {
            log.warn("Razorpay order creation failed: {}", e.getMessage());
            throw new BadRequestException("Razorpay order creation failed: " + e.getMessage());
        }
    }

    /**
     * Verifies the checkout signature. When the Razorpay order is linked to a local order, that
     * order is marked PAID (idempotent for the same payment id).
     */
    public Map<String, Object> verifyAndMarkPaid(String razorpayOrderId, String razorpayPaymentId,
                                                 String razorpaySignature) {
        ensureConfigured();
        if (isBlank(razorpayOrderId) || isBlank(razorpayPaymentId) || isBlank(razorpaySignature)) {
            throw new BadRequestException("Razorpay order id, payment id, and signature are required");
        }

        boolean valid;
        try {
            JSONObject attributes = new JSONObject();
            attributes.put("razorpay_order_id", razorpayOrderId.trim());
            attributes.put("razorpay_payment_id", razorpayPaymentId.trim());
            attributes.put("razorpay_signature", razorpaySignature.trim());
            valid = Utils.verifyPaymentSignature(attributes, keySecret);
        } catch (RazorpayException e) {
            throw new BadRequestException("Razorpay signature verification failed");
        }
        if (!valid) {
            throw new BadRequestException("Invalid Razorpay payment signature");
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("verified", true);
        response.put("razorpayOrderId", razorpayOrderId.trim());
        response.put("razorpayPaymentId", razorpayPaymentId.trim());

        try {
            OrderDTO order = orderService.markOrderPaidByRazorpay(razorpayOrderId, razorpayPaymentId);
            response.put("orderId", order.getId());
            response.put("status", order.getStatus());
        } catch (ResourceNotFoundException e) {
            // Standalone create-order calls have no local order to update.
            response.put("orderId", null);
            response.put("status", "VERIFIED");
        }
        return response;
    }

    /**
     * Verifies the raw webhook body with X-Razorpay-Signature. Duplicate "payment.captured" or
     * "order.paid" events are accepted and rely on OrderService idempotency.
     */
    public Map<String, Object> handleWebhook(String rawBody, String signature) {
        ensureWebhookConfigured();
        if (isBlank(signature)) {
            throw new BadRequestException("Missing X-Razorpay-Signature header");
        }
        if (rawBody == null || rawBody.isBlank()) {
            throw new BadRequestException("Webhook body is empty");
        }

        boolean valid;
        try {
            valid = Utils.verifyWebhookSignature(rawBody, signature.trim(), webhookSecret);
        } catch (RazorpayException e) {
            throw new BadRequestException("Razorpay webhook signature verification failed");
        }
        if (!valid) {
            throw new BadRequestException("Invalid Razorpay webhook signature");
        }

        JsonNode root;
        try {
            root = objectMapper.readTree(rawBody);
        } catch (Exception e) {
            throw new BadRequestException("Invalid Razorpay webhook payload");
        }

        String event = root.path("event").asText("");
        if (!"payment.captured".equals(event) && !"order.paid".equals(event)) {
            Map<String, Object> ignored = new LinkedHashMap<>();
            ignored.put("received", true);
            ignored.put("ignored", true);
            ignored.put("event", event);
            return ignored;
        }

        JsonNode payment = root.path("payload").path("payment").path("entity");
        String paymentId = payment.path("id").asText("");
        String razorpayOrderId = payment.path("order_id").asText("");
        if (razorpayOrderId.isBlank()) {
            razorpayOrderId = root.path("payload").path("order").path("entity").path("id").asText("");
        }
        if (paymentId.isBlank() || razorpayOrderId.isBlank()) {
            throw new BadRequestException("Webhook payload is missing payment id or order id");
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("received", true);
        response.put("event", event);
        response.put("razorpayOrderId", razorpayOrderId);
        response.put("razorpayPaymentId", paymentId);
        try {
            OrderDTO order = orderService.markOrderPaidByRazorpay(razorpayOrderId, paymentId);
            response.put("orderId", order.getId());
            response.put("status", order.getStatus());
        } catch (ResourceNotFoundException e) {
            // Acknowledge valid events for orders that are not linked locally.
            response.put("orderId", null);
            response.put("status", "NOT_LINKED");
        }
        return response;
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
