package almora.almorafinal;

import almora.almorafinal.Config.JwtService;
import almora.almorafinal.Config.LoginRateLimiter;
import almora.almorafinal.Config.SecurityConfig;
import almora.almorafinal.Controller.AdminController;
import almora.almorafinal.Controller.AuthController;
import almora.almorafinal.Controller.OrderController;
import almora.almorafinal.Controller.ProductController;
import almora.almorafinal.DTO.OrderDTO;
import almora.almorafinal.DTO.ProductDTO;
import almora.almorafinal.DTO.ProductRequest;
import almora.almorafinal.DTO.UserDTO;
import almora.almorafinal.Entities.Order;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.AdminAnalyticsService;
import almora.almorafinal.Services.ImageStorageService;
import almora.almorafinal.Services.OrderService;
import almora.almorafinal.Services.ReportService;
import almora.almorafinal.Services.ProductService;
import almora.almorafinal.Services.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {ProductController.class, OrderController.class, AuthController.class, AdminController.class})
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "JWT_SECRET=test-secret-key-at-least-32-characters-long")
class SecurityRulesTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private ProductService productService;
    @MockitoBean
    private ImageStorageService imageStorageService;
    @MockitoBean
    private OrderService orderService;
    @MockitoBean
    private UserService userService;
    @MockitoBean
    private LoginRateLimiter loginRateLimiter;
    @MockitoBean
    private AdminAnalyticsService adminAnalyticsService;
    @MockitoBean
    private ReportService reportService;

    private User userWithRole(User.Role role) {
        User user = new User("Test", "test@example.com", "hashed");
        user.setId(7L);
        user.setRole(role);
        return user;
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user);
    }

    @Test
    void productWriteRequiresAdmin() throws Exception {
        String body = "{\"name\":\"Shirt\",\"category\":\"MEN\",\"subCategory\":\"Shirt\",\"price\":100.0,\"stock\":5}";
        when(productService.addProduct(any(ProductRequest.class)))
                .thenReturn(ProductDTO.builder().id(1L).name("Shirt").build());

        mockMvc.perform(post("/api/products").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/products").contentType(MediaType.APPLICATION_JSON).content(body)
                        .header("Authorization", bearer(userWithRole(User.Role.USER))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/products").contentType(MediaType.APPLICATION_JSON).content(body)
                        .header("Authorization", bearer(userWithRole(User.Role.ADMIN))))
                .andExpect(status().isCreated());
    }

    @Test
    void productDeleteRequiresAdmin() throws Exception {
        mockMvc.perform(delete("/api/products/5"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/products/5")
                        .header("Authorization", bearer(userWithRole(User.Role.USER))))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/products/5")
                        .header("Authorization", bearer(userWithRole(User.Role.ADMIN))))
                .andExpect(status().isOk());
    }

    @Test
    void productReadIsPublic() throws Exception {
        when(productService.getProductById(3L))
                .thenReturn(ProductDTO.builder().id(3L).name("Dress").build());

        mockMvc.perform(get("/api/products/3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Dress"));
    }

    @Test
    void adminOrderEndpointsRequireAdmin() throws Exception {
        when(orderService.getAllOrders()).thenReturn(List.of());
        when(orderService.updateStatusAsAdmin(1L, Order.Status.SHIPPED))
                .thenReturn(OrderDTO.builder().id(1L).status(Order.Status.SHIPPED).build());

        mockMvc.perform(get("/api/orders/admin/all"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/orders/admin/all")
                        .header("Authorization", bearer(userWithRole(User.Role.USER))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/orders/admin/all")
                        .header("Authorization", bearer(userWithRole(User.Role.ADMIN))))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/orders/admin/1/status").param("status", "SHIPPED")
                        .header("Authorization", bearer(userWithRole(User.Role.USER))))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/orders/admin/1/status").param("status", "SHIPPED")
                        .header("Authorization", bearer(userWithRole(User.Role.ADMIN))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SHIPPED"));
    }

    @Test
    void adminUserEndpointsRequireAdmin() throws Exception {
        when(userService.getAllUsers()).thenReturn(List.of());
        when(userService.updateUserRole(7L, User.Role.ADMIN, "test@example.com"))
                .thenReturn(UserDTO.builder().id(7L).email("test@example.com").role("ADMIN").build());

        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", bearer(userWithRole(User.Role.USER))))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/admin/users/7/role")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"ADMIN\"}")
                        .header("Authorization", bearer(userWithRole(User.Role.USER))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", bearer(userWithRole(User.Role.ADMIN))))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/admin/users/7/role")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"ADMIN\"}")
                        .header("Authorization", bearer(userWithRole(User.Role.ADMIN))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void invalidTokenIsRejectedOnAdminEndpoint() throws Exception {
        mockMvc.perform(get("/api/orders/admin/all").header("Authorization", "Bearer not-a-real-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginIsPublicAndReturnsToken() throws Exception {
        User user = userWithRole(User.Role.USER);
        user.setEmail("alice@example.com");
        when(userService.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(userService.checkPassword(any(User.class), eq("secret123"))).thenReturn(true);
        when(userService.toDTO(user))
                .thenReturn(UserDTO.builder().id(7L).email("alice@example.com").role("USER").build());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"alice@example.com\",\"password\":\"secret123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.user.role").value("USER"));
    }
}
