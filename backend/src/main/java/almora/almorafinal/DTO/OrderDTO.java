package almora.almorafinal.DTO;

import almora.almorafinal.Entities.Order;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderDTO {
    private Long id;
    private Long userId;
    private String userEmail;
    private List<OrderItemDTO> items;
    private double totalAmount;
    private double totalPrice;
    private String shippingAddress;
    private String paymentIntentId;
    private Order.Status status;
    private LocalDateTime createdAt;
}
