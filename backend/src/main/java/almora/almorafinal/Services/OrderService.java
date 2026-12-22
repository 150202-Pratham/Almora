package almora.almorafinal.Services;

import almora.almorafinal.DTO.OrderDTO;
import almora.almorafinal.DTO.OrderItemDTO;
import almora.almorafinal.Entities.*;
import almora.almorafinal.Repository.CartRepository;
import almora.almorafinal.Repository.OrderRepository;
import almora.almorafinal.Repository.ProductRepository;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional
public class OrderService {

    /** The only statuses an order can still be cancelled from. */
    private static final Set<Order.Status> CANCELLABLE_FROM =
            EnumSet.of(Order.Status.PLACED, Order.Status.PENDING, Order.Status.PAID);

    private final OrderRepository orderRepo;
    private final CartRepository cartRepo;
    private final ProductRepository productRepo;
    private final EmailService emailService;

    @Transactional
    @CacheEvict(value = "products", allEntries = true)
    public OrderDTO placeOrder(User user, String paymentIntentId, String shippingAddress) {
        Cart cart = cartRepo.findByUser(user)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found for user"));

        if (cart.getItems() == null || cart.getItems().isEmpty()) {
            throw new BadRequestException("Cart is empty, cannot place order");
        }

        List<OrderItem> orderItems = cart.getItems().stream()
                .map(cartItem -> {
                    Product product = cartItem.getProduct();
                    int qty = cartItem.getQuantity();
                    // Atomic conditional update. 0 rows means stock is not enough; the exception
                    // rolls back the whole order, including earlier decrements.
                    if (product.getStock() != null) {
                        int updated = productRepo.decrementStockIfAvailable(product.getId(), qty);
                        if (updated == 0) {
                            throw new BadRequestException("Insufficient stock for product: " + product.getName());
                        }
                    }
                    double unitPrice = product.getPrice();
                    double subtotal = unitPrice * qty;
                    return OrderItem.builder()
                            .product(product)
                            .quantity(qty)
                            .price(unitPrice)
                            .subtotal(subtotal)
                            .build();
                })
                .toList();

        double total = orderItems.stream()
                .mapToDouble(OrderItem::getSubtotal)
                .sum();

        String normalizedIntentId = (paymentIntentId != null && !paymentIntentId.isBlank()) ? paymentIntentId.trim() : null;

        Order order = Order.builder()
                .user(user)
                .items(new java.util.ArrayList<>(orderItems))
                .totalAmount(total)
                .totalPrice(total)
                .status(normalizedIntentId != null ? Order.Status.PAID : Order.Status.PENDING)
                .shippingAddress(shippingAddress != null && !shippingAddress.isBlank() ? shippingAddress : "N/A")
                .paymentIntentId(normalizedIntentId)
                .createdAt(LocalDateTime.now())
                .build();

        Order savedOrder = orderRepo.save(order);

        if (user.getEmail() != null) {
            emailService.sendOrderConfirmation(
                    user.getEmail(),
                    String.valueOf(savedOrder.getId()),
                    savedOrder.getTotalAmount()
            );
        }

        cart.getItems().clear();
        cart.setTotal(0.0);
        cartRepo.save(cart);

        return toDTO(savedOrder);
    }

    @Transactional(readOnly = true)
    public List<OrderDTO> getOrderHistory(User user) {
        return orderRepo.findByUser(user).stream()
                .map(this::toDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDTO getOrderById(Long id, String email) {
        return toDTO(findOwnedOrder(id, email));
    }

    @Transactional(readOnly = true)
    public List<OrderDTO> getAllOrders() {
        return orderRepo.findAll().stream()
                .map(this::toDTO)
                .toList();
    }

    /**
     * Admin-only status update. Task 4 adds the lifecycle transition rules and stock restore.
     */
    public OrderDTO updateStatusAsAdmin(Long orderId, Order.Status status) {
        Order order = orderRepo.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id=" + orderId));
        order.setStatus(status);
        return toDTO(orderRepo.save(order));
    }

    /**
     * Customer-facing status change: cancelling is the only transition this endpoint allows, and
     * only while the order has not shipped yet. Fulfilment statuses (SHIPPED, DELIVERED) are set by
     * operations, not by the customer who owns the order.
     */
    public OrderDTO updateStatus(Long orderId, Order.Status status, String email) {
        Order order = findOwnedOrder(orderId, email);

        if (status != Order.Status.CANCELLED) {
            throw new BadRequestException("Customers can only cancel an order, not set it to " + status);
        }
        if (order.getStatus() == null || !CANCELLABLE_FROM.contains(order.getStatus())) {
            throw new BadRequestException("Order " + orderId + " can no longer be cancelled (status "
                    + order.getStatus() + ")");
        }

        order.setStatus(Order.Status.CANCELLED);
        Order saved = orderRepo.save(order);
        return toDTO(saved);
    }

    /**
     * Loads an order and asserts it belongs to the caller.
     * A mismatch is reported as "not found" so ids of other users' orders are not even confirmed
     * to exist - this endpoint pair is unauthenticated apart from the caller-supplied email.
     */
    private Order findOwnedOrder(Long orderId, String email) {
        Order order = orderRepo.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id=" + orderId));

        String owner = order.getUser() != null ? order.getUser().getEmail() : null;
        String requester = email != null ? email.trim() : "";

        if (owner == null || requester.isEmpty() || !owner.equalsIgnoreCase(requester)) {
            throw new ResourceNotFoundException("Order not found with id=" + orderId);
        }

        return order;
    }

    private OrderDTO toDTO(Order order) {
        List<OrderItemDTO> itemDTOs = order.getItems() != null
                ? order.getItems().stream()
                    .map(item -> {
                        Product p = item.getProduct();
                        String image = (p != null && p.getImageUrls() != null && !p.getImageUrls().isEmpty())
                                ? p.getImageUrls().get(0)
                                : null;
                        return OrderItemDTO.builder()
                                .id(item.getId())
                                .productId(p != null ? p.getId() : null)
                                .productName(p != null ? p.getName() : null)
                                .productImage(image)
                                .quantity(item.getQuantity())
                                .price(item.getPrice())
                                .subtotal(item.getSubtotal())
                                .build();
                    })
                    .toList()
                : List.of();

        return OrderDTO.builder()
                .id(order.getId())
                .userId(order.getUser() != null ? order.getUser().getId() : null)
                .userEmail(order.getUser() != null ? order.getUser().getEmail() : null)
                .items(itemDTOs)
                .totalAmount(order.getTotalAmount())
                .totalPrice(order.getTotalPrice())
                .shippingAddress(order.getShippingAddress())
                .paymentIntentId(order.getPaymentIntentId())
                .status(order.getStatus())
                .createdAt(order.getCreatedAt())
                .build();
    }
}
