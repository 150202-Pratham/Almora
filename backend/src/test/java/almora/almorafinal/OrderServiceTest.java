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
