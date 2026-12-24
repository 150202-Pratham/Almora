package almora.almorafinal;

import almora.almorafinal.Config.JwtService;
import almora.almorafinal.Config.LoginRateLimiter;
import almora.almorafinal.Controller.*;
import almora.almorafinal.DTO.*;
import almora.almorafinal.Entities.Order;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.*;
import almora.almorafinal.Entities.Address;
import almora.almorafinal.Entities.Contact;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ConflictException;
import almora.almorafinal.common.exception.RateLimitExceededException;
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
        ContactController.class,
        AdminController.class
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
    private ImageStorageService imageStorageService;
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
    private RazorpayService razorpayService;
    @MockitoBean
    private ContactService contactService;
    @MockitoBean
    private AdminAnalyticsService adminAnalyticsService;
    @MockitoBean
    private ReportService reportService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private LoginRateLimiter loginRateLimiter;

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
    void registerReturns201AndNoVerificationFlow() throws Exception {
        when(userService.registerUser(anyString(), anyString(), anyString()))
                .thenAnswer(inv -> {
                    User u = new User(inv.getArgument(0), inv.getArgument(1), "hashed");
                    u.setId(1L);
                    return u;
                });
        when(userService.toDTO(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            return UserDTO.builder().id(u.getId()).name(u.getName()).email(u.getEmail())
                    .phoneNumber(u.getPhoneNumber()).verified(false).role("USER").build();
        });
        when(userService.registerUser(anyString(), anyString(), anyString()))
                .thenAnswer(inv -> {
                    User u = new User(inv.getArgument(0), inv.getArgument(1), "hashed");
                    u.setId(1L);
                    return u;
                });
        when(userService.toDTO(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            return UserDTO.builder().id(u.getId()).name(u.getName()).email(u.getEmail())
                    .phoneNumber(u.getPhoneNumber()).verified(false).role("USER").build();
        });
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Alice\",\"email\":\"alice@example.com\",\"password\":\"password123\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("alice@example.com"));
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
    void razorpayCreateOrderUsesService() throws Exception {
        when(razorpayService.createOrder(eq(42L), isNull(), isNull(), isNull()))
                .thenReturn(Map.of("razorpayOrderId", "order_test123", "amount", 1500.0));

        mockMvc.perform(post("/api/payment/razorpay/create-order")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderId\":42}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.razorpayOrderId").value("order_test123"));

        verify(razorpayService).createOrder(42L, null, null, null);
    }

    @Test
    void razorpayVerifySignatureValidatesBody() throws Exception {
        mockMvc.perform(post("/api/payment/razorpay/verify-signature")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"razorpayOrderId\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.razorpayOrderId").exists())
                .andExpect(jsonPath("$.errors.razorpayPaymentId").exists())
                .andExpect(jsonPath("$.errors.razorpaySignature").exists());

        when(razorpayService.verifyAndMarkPaid("order_test123", "pay_test456", "sig"))
                .thenReturn(Map.of("verified", true, "status", "PAID"));

        mockMvc.perform(post("/api/payment/razorpay/verify-signature")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"razorpayOrderId\":\"order_test123\",\"razorpayPaymentId\":\"pay_test456\",\"razorpaySignature\":\"sig\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verified").value(true));
    }

    @Test
    void razorpayWebhookPassesRawBodyAndSignatureHeader() throws Exception {
        String body = "{\"event\":\"payment.captured\"}";
        when(razorpayService.handleWebhook(body, "sig123"))
                .thenReturn(Map.of("received", true));

        mockMvc.perform(post("/api/payment/razorpay/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Razorpay-Signature", "sig123")
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").value(true));

        verify(razorpayService).handleWebhook(body, "sig123");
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
    void productCreateValidatesBodyAndBindsRequestDto() throws Exception {
        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.category").exists())
                .andExpect(jsonPath("$.errors.subCategory").exists())
                .andExpect(jsonPath("$.errors.price").exists());

        when(productService.addProduct(any(ProductRequest.class)))
                .thenReturn(ProductDTO.builder().id(5L).name("Shirt").price(499.0).build());

        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Shirt\",\"category\":\"MEN\",\"subCategory\":\"Shirt\",\"price\":499.0,\"stock\":3,\"id\":999,\"reviews\":[]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(5))
                .andExpect(jsonPath("$.name").value("Shirt"));

        ArgumentCaptor<ProductRequest> captor = ArgumentCaptor.forClass(ProductRequest.class);
        verify(productService).addProduct(captor.capture());
        assertEquals("Shirt", captor.getValue().getName());
        assertEquals(499.0, captor.getValue().getPrice());
        assertEquals(3, captor.getValue().getStock());
    }

    @Test
    void productUpdateValidatesBody() throws Exception {
        mockMvc.perform(put("/api/products/5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Shirt\",\"category\":\"MEN\",\"subCategory\":\"Shirt\",\"price\":-1,\"stock\":-2}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.price").exists())
                .andExpect(jsonPath("$.errors.stock").exists());
    }

    @Test
    void addressUsesRequestDtoAndReturnsDto() throws Exception {
        mockMvc.perform(post("/api/addresses/user/5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fullName").exists())
                .andExpect(jsonPath("$.errors.street").exists())
                .andExpect(jsonPath("$.errors.postalCode").exists());

        when(addressService.saveAddress(eq(5L), any(Address.class)))
                .thenReturn(AddressDTO.builder().id(9L).userId(5L).fullName("Alice").build());

        mockMvc.perform(post("/api/addresses/user/5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Alice\",\"phoneNumber\":\"123\",\"street\":\"Main St\",\"city\":\"Pune\",\"state\":\"MH\",\"postalCode\":\"411001\",\"user\":{\"id\":1}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.addressId").value(9));

        ArgumentCaptor<Address> captor = ArgumentCaptor.forClass(Address.class);
        verify(addressService).saveAddress(eq(5L), captor.capture());
        assertEquals("Alice", captor.getValue().getFullName());
        assertNull(captor.getValue().getUser());
    }

    @Test
    void contactValidatesBodyAndReturnsDto() throws Exception {
        mockMvc.perform(post("/api/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"email\":\"bad\",\"subject\":\"\",\"message\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.subject").exists())
                .andExpect(jsonPath("$.errors.message").exists());

        Contact saved = new Contact();
        saved.setId(11L);
        saved.setName("Alice");
        saved.setEmail("alice@example.com");
        saved.setSubject("Hi");
        saved.setMessage("Hello");
        when(contactService.saveContact(any(Contact.class))).thenReturn(saved);

        mockMvc.perform(post("/api/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Alice\",\"email\":\"alice@example.com\",\"subject\":\"Hi\",\"message\":\"Hello\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(11))
                .andExpect(jsonPath("$.status").value("new"))
                .andExpect(jsonPath("$.email").value("alice@example.com"));
    }

    @Test
    void loginFailureAndRateLimitUseAdviceShape() throws Exception {
        when(userService.findByEmail("alice@example.com")).thenReturn(Optional.empty());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"alice@example.com\",\"password\":\"wrong123\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Invalid email or password"))
                .andExpect(jsonPath("$.timestamp").exists());

        doThrow(new RateLimitExceededException("Too many login attempts. Try again later."))
                .when(loginRateLimiter).checkAllowed(anyString());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"alice@example.com\",\"password\":\"wrong123\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.message").value("Too many login attempts. Try again later."))
                .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    void adminListsUsersAndChangesRole() throws Exception {
        UserDTO alice = UserDTO.builder().id(2L).name("Alice").email("alice@example.com").role("USER").build();
        when(userService.getAllUsers()).thenReturn(List.of(alice));

        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].email").value("alice@example.com"))
                .andExpect(jsonPath("$[0].role").value("USER"));

        when(userService.updateUserRole(2L, User.Role.ADMIN, "admin@example.com"))
                .thenReturn(UserDTO.builder().id(2L).name("Alice").email("alice@example.com").role("ADMIN").build());

        mockMvc.perform(put("/api/admin/users/2/role")
                        .principal(() -> "admin@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"));

        verify(userService).updateUserRole(2L, User.Role.ADMIN, "admin@example.com");
    }

    @Test
    void adminRoleUpdateRejectsInvalidRoleAndSelfDemotion() throws Exception {
        mockMvc.perform(put("/api/admin/users/2/role")
                        .principal(() -> "admin@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"SUPERUSER\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Role must be USER or ADMIN"));

        when(userService.updateUserRole(1L, User.Role.USER, "admin@example.com"))
                .thenThrow(new BadRequestException("You cannot remove your own admin role"));

        mockMvc.perform(put("/api/admin/users/1/role")
                        .principal(() -> "admin@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"USER\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You cannot remove your own admin role"));
    }

    @Test
    void deleteMissingProductReturns404() throws Exception {
        doThrow(new ResourceNotFoundException("Product Not Found with id=55")).when(productService).delete(55L);

        mockMvc.perform(delete("/api/products/55"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }
}
