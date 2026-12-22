package almora.almorafinal;

import almora.almorafinal.Config.JwtService;
import almora.almorafinal.Controller.*;
import almora.almorafinal.DTO.*;
import almora.almorafinal.Entities.Order;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.*;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ConflictException;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {
        UserController.class,
        AuthController.class,
        ProductController.class,
        CartController.class,
        OrderController.class,
        ReviewController.class,
        AddressController.class,
        PaymentController.class,
        ContactController.class
})
@AutoConfigureMockMvc(addFilters = false)
class ApiControllersWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserService userService;
    @MockitoBean
    private ProductService productService;
    @MockitoBean
    private CartService cartService;
    @MockitoBean
    private OrderService orderService;
    @MockitoBean
    private ReviewService reviewService;
    @MockitoBean
    private AddressService addressService;
    @MockitoBean
    private StripeService stripeService;
    @MockitoBean
    private ContactService contactService;
    @MockitoBean
    private JwtService jwtService;

    @Test
    void registerSuccessDoesNotLeakPassword() throws Exception {
        User user = new User("Alice", "alice@example.com", "hashedSecret");
        user.setId(1L);
        UserDTO dto = UserDTO.builder()
                .id(1L)
                .name("Alice")
                .email("alice@example.com")
                .verified(false)
                .createdAt(Instant.now())
                .build();

        when(userService.registerUser("Alice", "alice@example.com", "password123")).thenReturn(user);
        when(userService.toDTO(user)).thenReturn(dto);

        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Alice\",\"email\":\"alice@example.com\",\"password\":\"password123\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.email").value("alice@example.com"))
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void registerDuplicateEmailReturns409() throws Exception {
        when(userService.registerUser(anyString(), anyString(), anyString()))
                .thenThrow(new ConflictException("Email already in use"));

        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Alice\",\"email\":\"alice@example.com\",\"password\":\"password123\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Email already in use"));
    }

    @Test
    void verifyEmailValidAndInvalid() throws Exception {
        when(userService.verifyUser("good-token")).thenReturn(true);
        when(userService.verifyUser("bad-token")).thenReturn(false);

        mockMvc.perform(get("/api/auth/verify-email").param("token", "good-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Email verified successfully"));

        mockMvc.perform(get("/api/auth/verify-email").param("token", "bad-token"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Invalid or expired token"));
    }

    @Test
    void notFoundReturns404AcrossControllers() throws Exception {
        when(productService.getProductById(99L)).thenThrow(new ResourceNotFoundException("Product Not Found with id=99"));
        when(orderService.getOrderById(eq(99L), anyString())).thenThrow(new ResourceNotFoundException("Order not found with id=99"));
        when(addressService.getAddressesByUser(99L)).thenThrow(new ResourceNotFoundException("User not found with id=99"));
        when(reviewService.getReviewsForProduct(99L)).thenThrow(new ResourceNotFoundException("Product not found with id=99"));
        when(userService.findByEmail("missing@example.com")).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/products/99")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/orders/get/99").param("email", "alice@example.com")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/addresses/user/99")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/reviews/product/99")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/cart").param("email", "missing@example.com")).andExpect(status().isNotFound());
    }

    @Test
    void validationErrorsReturn400WithFieldMap() throws Exception {
        mockMvc.perform(post("/api/payment/create-intent")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":-5}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.amount").exists());

        mockMvc.perform(post("/api/reviews/addReview")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":1,\"userId\":1,\"rating\":7,\"comment\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.rating").exists())
                .andExpect(jsonPath("$.errors.comment").exists());
    }

    @Test
    void placeOrderUsesOrderServiceAndReturns201() throws Exception {
        User user = new User("Alice", "alice@example.com", "hashed");
        user.setId(1L);
        OrderDTO orderDTO = OrderDTO.builder()
                .id(42L)
                .userId(1L)
                .userEmail("alice@example.com")
                .totalAmount(1500.0)
                .totalPrice(1500.0)
                .status(Order.Status.PENDING)
                .items(List.of())
                .build();

        when(userService.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(orderService.placeOrder(eq(user), isNull(), eq("123 Main St"))).thenReturn(orderDTO);

        mockMvc.perform(post("/api/orders/place")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "alice@example.com",
                                "shippingAddress", "123 Main St",
                                "paymentMethod", "cod"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.orderId").value(42))
                .andExpect(jsonPath("$.totalAmount").value(1500.0))
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void placeOrderEmptyCartReturns400() throws Exception {
        User user = new User("Alice", "alice@example.com", "hashed");
        user.setId(1L);

        when(userService.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(orderService.placeOrder(eq(user), isNull(), any()))
                .thenThrow(new BadRequestException("Cart is empty, cannot place order"));

        mockMvc.perform(post("/api/orders/place")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"alice@example.com\",\"shippingAddress\":\"123 Main St\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Cart is empty, cannot place order"));
    }

    @Test
    void productListBindsPagingSearchCategoryAndSort() throws Exception {
        mockMvc.perform(get("/api/products")
                        .param("page", "1")
                        .param("size", "5")
                        .param("search", "shirt")
                        .param("category", "MEN")
                        .param("sort", "price,desc"))
                .andExpect(status().isOk());

        ArgumentCaptor<ProductFilterRequest> filterCaptor = ArgumentCaptor.forClass(ProductFilterRequest.class);
        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(productService).getAllProducts(filterCaptor.capture(), pageableCaptor.capture());

        ProductFilterRequest filter = filterCaptor.getValue();
        assertEquals("shirt", filter.getSearch());
        assertEquals(almora.almorafinal.Entities.Product.Category.MEN, filter.getCategory());
        assertNull(filter.getKeyword());

        Pageable pageable = pageableCaptor.getValue();
        assertEquals(1, pageable.getPageNumber());
        assertEquals(5, pageable.getPageSize());
        assertEquals(PageRequest.of(1, 5, Sort.by(Sort.Direction.DESC, "price")), pageable);
    }

    @Test
    void deleteMissingProductReturns404() throws Exception {
        doThrow(new ResourceNotFoundException("Product Not Found with id=55")).when(productService).delete(55L);

        mockMvc.perform(delete("/api/products/55"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }
}
