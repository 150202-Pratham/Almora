package almora.almorafinal;

import almora.almorafinal.DTO.OrderDTO;
import almora.almorafinal.Entities.*;
import almora.almorafinal.Repository.CartRepository;
import almora.almorafinal.Repository.OrderRepository;
import almora.almorafinal.Repository.ProductRepository;
import almora.almorafinal.Services.EmailService;
import almora.almorafinal.Services.OrderService;
import almora.almorafinal.common.exception.BadRequestException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepo;
    @Mock
    private CartRepository cartRepo;
    @Mock
    private ProductRepository productRepo;
    @Mock
    private EmailService emailService;

    private OrderService orderService;

    @BeforeEach
    void setUp() {
        orderService = new OrderService(orderRepo, cartRepo, productRepo, emailService);
    }

    private Cart cartWith(Product product, int quantity) {
        CartItem item = CartItem.builder()
                .product(product)
                .quantity(quantity)
                .subtotal(product.getPrice() * quantity)
                .build();
        Cart cart = Cart.builder()
                .user(new User("Alice", "alice@example.com", "hashed"))
                .items(new ArrayList<>(List.of(item)))
                .build();
        cart.recalculateTotal();
        return cart;
    }

    private Product product(Long id, String name, Integer stock) {
        return Product.builder()
                .id(id)
                .name(name)
                .category(Product.Category.MEN)
                .subCategory("Shirt")
                .price(500.0)
                .stock(stock)
                .imageUrls(new ArrayList<>())
                .build();
    }

    @Test
    void placeOrderUsesAtomicStockUpdateAndClearsCart() {
        User user = new User("Alice", "alice@example.com", "hashed");
        user.setId(1L);
        Product product = product(7L, "Shirt", 5);
        Cart cart = cartWith(product, 2);

        when(cartRepo.findByUser(user)).thenReturn(Optional.of(cart));
        when(productRepo.decrementStockIfAvailable(7L, 2)).thenReturn(1);
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> {
            Order order = inv.getArgument(0);
            order.setId(100L);
            return order;
        });

        OrderDTO result = orderService.placeOrder(user, null, "123 Main St");

        assertEquals(100L, result.getId());
        assertEquals(Order.Status.PENDING, result.getStatus());
        assertEquals(1000.0, result.getTotalAmount());
        verify(productRepo).decrementStockIfAvailable(7L, 2);
        verify(productRepo, never()).save(any(Product.class));
        assertTrue(cart.getItems().isEmpty());
        assertEquals(0.0, cart.getTotal());
        verify(cartRepo).save(cart);
        verify(emailService).sendOrderConfirmation("alice@example.com", "100", 1000.0);
    }

    @Test
    void placeOrderFailsAndSkipsOrderWhenStockUpdateReturnsZero() {
        User user = new User("Alice", "alice@example.com", "hashed");
        user.setId(1L);
        Product product = product(7L, "Shirt", 1);
        Cart cart = cartWith(product, 2);

        when(cartRepo.findByUser(user)).thenReturn(Optional.of(cart));
        when(productRepo.decrementStockIfAvailable(7L, 2)).thenReturn(0);

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> orderService.placeOrder(user, null, "123 Main St"));
        assertTrue(ex.getMessage().contains("Insufficient stock for product: Shirt"));

        verify(orderRepo, never()).save(any(Order.class));
        verify(cartRepo, never()).save(any(Cart.class));
        verify(emailService, never()).sendOrderConfirmation(anyString(), anyString(), anyDouble());
        assertFalse(cart.getItems().isEmpty());
    }

    private Order orderWithStatus(Order.Status status, Product... productsWithQty) {
        User user = new User("Alice", "alice@example.com", "hashed");
        user.setId(1L);
        Order order = Order.builder()
                .id(50L)
                .user(user)
                .status(status)
                .items(new ArrayList<>())
                .totalAmount(500.0)
                .totalPrice(500.0)
                .build();
        for (Product product : productsWithQty) {
            int qty = product.getId() != null && product.getId() == 8L ? 1 : 2;
            order.getItems().add(OrderItem.builder()
                    .product(product)
                    .quantity(qty)
                    .price(product.getPrice())
                    .subtotal(product.getPrice() * qty)
                    .build());
        }
        return order;
    }

    @Test
    void adminCanMoveOrderThroughLifecycle() {
        Product product = product(7L, "Shirt", 5);
        Order order = orderWithStatus(Order.Status.PENDING, product);
        when(orderRepo.findById(50L)).thenReturn(Optional.of(order));
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals(Order.Status.PAID, orderService.updateStatusAsAdmin(50L, Order.Status.PAID).getStatus());
        assertEquals(Order.Status.SHIPPED, orderService.updateStatusAsAdmin(50L, Order.Status.SHIPPED).getStatus());
        assertEquals(Order.Status.DELIVERED, orderService.updateStatusAsAdmin(50L, Order.Status.DELIVERED).getStatus());
        verify(productRepo, never()).incrementStock(anyLong(), anyInt());
    }

    @Test
    void adminCannotSkipOrGoBackInLifecycle() {
        Product product = product(7L, "Shirt", 5);
        Order order = orderWithStatus(Order.Status.PENDING, product);
        when(orderRepo.findById(50L)).thenReturn(Optional.of(order));

        assertThrows(BadRequestException.class,
                () -> orderService.updateStatusAsAdmin(50L, Order.Status.SHIPPED));
        assertThrows(BadRequestException.class,
                () -> orderService.updateStatusAsAdmin(50L, Order.Status.DELIVERED));

        order.setStatus(Order.Status.PAID);
        assertThrows(BadRequestException.class,
                () -> orderService.updateStatusAsAdmin(50L, Order.Status.PENDING));

        order.setStatus(Order.Status.SHIPPED);
        assertThrows(BadRequestException.class,
                () -> orderService.updateStatusAsAdmin(50L, Order.Status.CANCELLED));

        order.setStatus(Order.Status.CANCELLED);
        assertThrows(BadRequestException.class,
                () -> orderService.updateStatusAsAdmin(50L, Order.Status.PAID));

        verify(orderRepo, never()).save(any(Order.class));
        verify(productRepo, never()).incrementStock(anyLong(), anyInt());
    }

    @Test
    void cancelRestoresStockAndASecondCancelIsRejected() {
        Product shirt = product(7L, "Shirt", 5);
        Product pants = product(8L, "Pants", 4);
        Order order = orderWithStatus(Order.Status.PAID, shirt, pants);
        when(orderRepo.findById(50L)).thenReturn(Optional.of(order));
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderDTO cancelled = orderService.updateStatusAsAdmin(50L, Order.Status.CANCELLED);

        assertEquals(Order.Status.CANCELLED, cancelled.getStatus());
        verify(productRepo).incrementStock(7L, 2);
        verify(productRepo).incrementStock(8L, 1);

        assertThrows(BadRequestException.class,
                () -> orderService.updateStatusAsAdmin(50L, Order.Status.CANCELLED));
        verify(productRepo, times(1)).incrementStock(7L, 2);
    }

    @Test
    void customerCanOnlyCancelBeforeShipmentAndRestoresStock() {
        Product shirt = product(7L, "Shirt", 5);
        Order order = orderWithStatus(Order.Status.PENDING, shirt);
        when(orderRepo.findById(50L)).thenReturn(Optional.of(order));
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThrows(BadRequestException.class,
                () -> orderService.updateStatus(50L, Order.Status.SHIPPED, "alice@example.com"));
        // Another user's order is reported as not found.
        assertThrows(almora.almorafinal.common.exception.ResourceNotFoundException.class,
                () -> orderService.updateStatus(50L, Order.Status.CANCELLED, "other@example.com"));
        verify(productRepo, never()).incrementStock(anyLong(), anyInt());

        OrderDTO cancelled = orderService.updateStatus(50L, Order.Status.CANCELLED, "alice@example.com");
        assertEquals(Order.Status.CANCELLED, cancelled.getStatus());
        verify(productRepo).incrementStock(7L, 2);

        order.setStatus(Order.Status.SHIPPED);
        assertThrows(BadRequestException.class,
                () -> orderService.updateStatus(50L, Order.Status.CANCELLED, "alice@example.com"));
    }

    @Test
    void razorpayLinkAndMarkPaidAreIdempotent() {
        Product product = product(7L, "Shirt", 5);
        Order order = orderWithStatus(Order.Status.PENDING, product);
        when(orderRepo.findById(50L)).thenReturn(Optional.of(order));
        when(orderRepo.findByRazorpayOrderId("order_test123")).thenReturn(Optional.of(order));
        when(orderRepo.findByRazorpayPaymentId("pay_test456")).thenReturn(Optional.empty());
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        orderService.linkRazorpayOrder(50L, "order_test123");
        assertEquals("order_test123", order.getRazorpayOrderId());

        OrderDTO paid = orderService.markOrderPaidByRazorpay("order_test123", "pay_test456");
        assertEquals(Order.Status.PAID, paid.getStatus());
        assertEquals("pay_test456", order.getRazorpayPaymentId());

        // Same payment id again: no exception, no extra save.
        OrderDTO repeat = orderService.markOrderPaidByRazorpay("order_test123", "pay_test456");
        assertEquals(Order.Status.PAID, repeat.getStatus());
        verify(orderRepo, times(2)).save(any(Order.class));

        // A different payment id cannot mark an already paid order again.
        assertThrows(BadRequestException.class,
                () -> orderService.markOrderPaidByRazorpay("order_test123", "pay_other"));
        verify(orderRepo, times(2)).save(any(Order.class));
    }

    @Test
    void razorpayPaymentIdCannotBelongToTwoOrders() {
        Product product = product(7L, "Shirt", 5);
        Order order = orderWithStatus(Order.Status.PENDING, product);
        Order other = orderWithStatus(Order.Status.PAID, product);
        other.setId(99L);
        when(orderRepo.findByRazorpayOrderId("order_test123")).thenReturn(Optional.of(order));
        when(orderRepo.findByRazorpayPaymentId("pay_test456")).thenReturn(Optional.of(other));

        assertThrows(almora.almorafinal.common.exception.ConflictException.class,
                () -> orderService.markOrderPaidByRazorpay("order_test123", "pay_test456"));
        verify(orderRepo, never()).save(any(Order.class));
    }

    @Test
    void razorpayCannotPayCancelledOrderOrLinkPaidOrder() {
        Product product = product(7L, "Shirt", 5);
        Order cancelled = orderWithStatus(Order.Status.CANCELLED, product);
        when(orderRepo.findById(50L)).thenReturn(Optional.of(cancelled));
        when(orderRepo.findByRazorpayOrderId("order_cancelled")).thenReturn(Optional.of(cancelled));

        assertThrows(BadRequestException.class, () -> orderService.getPayableOrder(50L));
        assertThrows(BadRequestException.class, () -> orderService.linkRazorpayOrder(50L, "order_x"));
        assertThrows(BadRequestException.class,
                () -> orderService.markOrderPaidByRazorpay("order_cancelled", "pay_test456"));
        verify(orderRepo, never()).save(any(Order.class));
    }

    @Test
    void placeOrderSkipsStockUpdateWhenProductStockIsNull() {
        User user = new User("Alice", "alice@example.com", "hashed");
        user.setId(1L);
        Product product = product(7L, "Shirt", null);
        Cart cart = cartWith(product, 2);

        when(cartRepo.findByUser(user)).thenReturn(Optional.of(cart));
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> {
            Order order = inv.getArgument(0);
            order.setId(101L);
            return order;
        });

        OrderDTO result = orderService.placeOrder(user, null, "123 Main St");

        assertEquals(101L, result.getId());
        verify(productRepo, never()).decrementStockIfAvailable(anyLong(), anyInt());
    }
}
