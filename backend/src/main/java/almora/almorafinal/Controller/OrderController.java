package almora.almorafinal.Controller;

import almora.almorafinal.DTO.OrderDTO;
import almora.almorafinal.Entities.Order;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.OrderService;
import almora.almorafinal.Services.UserService;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import almora.almorafinal.common.validation.Emails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final UserService userService;

    public record PlaceOrderRequest(
            @Email(message = "Invalid email format") @NotBlank(message = "Email is required") String email,
            String shippingAddress,
            String paymentMethod,
            String paymentIntentId
    ) {}

    public OrderController(OrderService orderService, UserService userService) {
        this.orderService = orderService;
        this.userService = userService;
    }

    private User findUser(String email) {
        return userService.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }

    @PostMapping("/place")
    public ResponseEntity<Map<String, Object>> placeOrder(@Valid @RequestBody PlaceOrderRequest request) {
        User user = findUser(request.email());
        OrderDTO savedOrder = orderService.placeOrder(user, request.paymentIntentId(), request.shippingAddress());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Order placed successfully");
        response.put("orderId", savedOrder.getId());
        response.put("paymentIntentId", savedOrder.getPaymentIntentId());
        response.put("status", savedOrder.getStatus());
        response.put("totalAmount", savedOrder.getTotalAmount());
        response.put("order", savedOrder);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/history")
    public ResponseEntity<List<OrderDTO>> getHistory(@RequestParam String email) {
        return ResponseEntity.ok(orderService.getOrderHistory(findUser(Emails.requireValid(email))));
    }

    @GetMapping("/get/{id}")
    public ResponseEntity<OrderDTO> getOrder(@PathVariable Long id,
                                             @RequestParam String email) {
        return ResponseEntity.ok(orderService.getOrderById(id, Emails.requireValid(email)));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateStatus(@PathVariable Long id,
                                                            @RequestParam Order.Status status,
                                                            @RequestParam String email) {
        OrderDTO updated = orderService.updateStatus(id, status, Emails.requireValid(email));
        return ResponseEntity.ok(Map.of(
                "message", "Order status updated",
                "status", updated.getStatus()
        ));
    }

    @GetMapping("/admin/all")
    public ResponseEntity<List<OrderDTO>> getAllOrders() {
        return ResponseEntity.ok(orderService.getAllOrders());
    }

    @PutMapping("/admin/{id}/status")
    public ResponseEntity<Map<String, Object>> adminUpdateStatus(@PathVariable Long id,
                                                                 @RequestParam Order.Status status) {
        OrderDTO updated = orderService.updateStatusAsAdmin(id, status);
        return ResponseEntity.ok(Map.of(
                "message", "Order status updated",
                "status", updated.getStatus()
        ));
    }
}
