package almora.almorafinal;

import almora.almorafinal.DTO.OrderDTO;
import almora.almorafinal.Entities.Order;
import almora.almorafinal.Services.OrderService;
import almora.almorafinal.Services.RazorpayService;
import almora.almorafinal.common.exception.BadRequestException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RazorpayServiceTest {

    private static final String KEY_ID = "rzp_test_key";
    private static final String KEY_SECRET = "test_secret";
    private static final String WEBHOOK_SECRET = "whsec_test";

    @Mock
    private OrderService orderService;

    private RazorpayService razorpayService;

    @BeforeEach
    void setUp() {
        razorpayService = new RazorpayService(KEY_ID, KEY_SECRET, WEBHOOK_SECRET, orderService, new ObjectMapper());
    }

    private String hmac(String payload, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void validCheckoutSignatureMarksOrderPaid() throws Exception {
        String signature = hmac("order_test123|pay_test456", KEY_SECRET);
        when(orderService.markOrderPaidByRazorpay("order_test123", "pay_test456"))
                .thenReturn(OrderDTO.builder().id(5L).status(Order.Status.PAID).build());

        Map<String, Object> result = razorpayService.verifyAndMarkPaid("order_test123", "pay_test456", signature);

        assertEquals(true, result.get("verified"));
        assertEquals(5L, result.get("orderId"));
        assertEquals(Order.Status.PAID, result.get("status"));
        verify(orderService).markOrderPaidByRazorpay("order_test123", "pay_test456");
    }

    @Test
    void invalidCheckoutSignatureIsRejectedBeforeTouchingOrders() throws Exception {
        String signature = hmac("order_test123|pay_test456", "wrong_secret");
        assertThrows(BadRequestException.class,
                () -> razorpayService.verifyAndMarkPaid("order_test123", "pay_test456", signature));
        verifyNoInteractions(orderService);
    }

    @Test
    void validWebhookEventMarksOrderPaidAndDuplicateIsAcknowledged() throws Exception {
        String body = "{\"event\":\"payment.captured\",\"payload\":{\"payment\":{\"entity\":"
                + "{\"id\":\"pay_test456\",\"order_id\":\"order_test123\",\"status\":\"captured\",\"amount\":50000}}}}";
        String signature = hmac(body, WEBHOOK_SECRET);
        when(orderService.markOrderPaidByRazorpay("order_test123", "pay_test456"))
                .thenReturn(OrderDTO.builder().id(5L).status(Order.Status.PAID).build());

        Map<String, Object> first = razorpayService.handleWebhook(body, signature);
        Map<String, Object> second = razorpayService.handleWebhook(body, signature);

        assertEquals(true, first.get("received"));
        assertEquals(5L, first.get("orderId"));
        assertEquals(Order.Status.PAID, first.get("status"));
        assertEquals(true, second.get("received"));
        assertEquals(Order.Status.PAID, second.get("status"));
        verify(orderService, times(2)).markOrderPaidByRazorpay("order_test123", "pay_test456");
    }

    @Test
    void webhookWithBadSignatureIsRejected() throws Exception {
        String body = "{\"event\":\"payment.captured\",\"payload\":{}}";
        assertThrows(BadRequestException.class,
                () -> razorpayService.handleWebhook(body, hmac(body, "wrong_secret")));
        verifyNoInteractions(orderService);
    }

    @Test
    void webhookIgnoresUnrelatedEvents() throws Exception {
        String body = "{\"event\":\"payment.failed\",\"payload\":{}}";
        Map<String, Object> result = razorpayService.handleWebhook(body, hmac(body, WEBHOOK_SECRET));
        assertEquals(true, result.get("received"));
        assertEquals(true, result.get("ignored"));
        verifyNoInteractions(orderService);
    }

    @Test
    void createOrderValidatesConfigAndAmount() {
        RazorpayService unconfigured = new RazorpayService("", "", "", orderService, new ObjectMapper());

        assertThrows(BadRequestException.class, () -> unconfigured.createOrder(1L, null, null, null));
        assertThrows(BadRequestException.class, () -> razorpayService.createOrder(null, 0.0, "INR", null));
        assertThrows(BadRequestException.class, () -> razorpayService.createOrder(null, 100.0, "USD", null));
        verifyNoInteractions(orderService);
    }
}
