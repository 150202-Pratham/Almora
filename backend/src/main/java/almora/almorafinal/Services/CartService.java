package almora.almorafinal.Services;

import almora.almorafinal.DTO.CartDTO;
import almora.almorafinal.DTO.CartItemDTO;
import almora.almorafinal.Entities.Cart;
import almora.almorafinal.Entities.CartItem;
import almora.almorafinal.Entities.Product;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Repository.CartRepository;
import almora.almorafinal.Repository.ProductRepository;
import almora.almorafinal.Repository.UserRepository;
import almora.almorafinal.common.exception.BadRequestException;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.hibernate.Hibernate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class CartService {

    private final CartRepository cartRepo;
    private final ProductRepository productRepo;
    private final UserRepository userRepository;

    public CartDTO toCartDTO(Cart cart) {
        cart.getItems().forEach(item -> {
            Product product = item.getProduct();
            Hibernate.initialize(product);
            Hibernate.initialize(product.getImageUrls());
        });

        return CartDTO.builder()
                .id(cart.getId())
                .userId(cart.getUser().getId())
                .total(cart.getTotal())
                .items(cart.getItems().stream()
                        .map(this::convertToItemDTO)
                        .collect(Collectors.toList()))
                .build();
    }

    private CartItemDTO convertToItemDTO(CartItem item) {
        Product product = item.getProduct();
        return CartItemDTO.builder()
                .id(item.getId())
                .productId(product.getId())
                .productName(product.getName())
                .productBrand(product.getBrand())
                .productImage(product.getImageUrls() != null && !product.getImageUrls().isEmpty()
                        ? product.getImageUrls().get(0)
                        : null)
                .price(product.getPrice())
                .quantity(item.getQuantity())
                .subtotal(item.getSubtotal())
                .build();
    }

    public CartDTO getCart(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id=" + userId));

        Cart cart = cartRepo.findByUser(user)
                .orElseGet(() -> cartRepo.save(Cart.builder().user(user).total(0.0).build()));
        cart.recalculateTotal();
        return toCartDTO(cart);
    }

    public CartDTO addItem(Long userId, Long productId, int quantity) {
        if (quantity <= 0) {
            throw new BadRequestException("Quantity must be greater than zero");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id=" + userId));

        Cart cart = cartRepo.findByUser(user)
                .orElseGet(() -> Cart.builder().user(user).total(0.0).build());

        Product product = productRepo.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id=" + productId));

        CartItem existingItem = cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(productId))
                .findFirst()
                .orElse(null);

        int requestedQty = existingItem != null ? existingItem.getQuantity() + quantity : quantity;
        if (product.getStock() != null && requestedQty > product.getStock()) {
            throw new BadRequestException("Requested quantity exceeds available stock (" + product.getStock() + ")");
        }

        if (existingItem != null) {
            existingItem.setQuantity(requestedQty);
            existingItem.setSubtotal(requestedQty * product.getPrice());
        } else {
            CartItem newItem = CartItem.builder()
                    .product(product)
                    .quantity(quantity)
                    .subtotal(quantity * product.getPrice())
                    .build();
            cart.getItems().add(newItem);
        }

        cart.recalculateTotal();
        Cart savedCart = cartRepo.save(cart);
        return toCartDTO(savedCart);
    }

    public CartDTO updateItem(Long userId, Long productId, int newQuantity) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id=" + userId));

        Cart cart = cartRepo.findByUser(user)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found for user"));

        CartItem target = cart.getItems().stream()
                .filter(item -> item.getProduct().getId().equals(productId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Product not found in cart"));

        if (newQuantity <= 0) {
            cart.getItems().remove(target);
        } else {
            Product product = target.getProduct();
            if (product.getStock() != null && newQuantity > product.getStock()) {
                throw new BadRequestException("Requested quantity exceeds available stock (" + product.getStock() + ")");
            }
            target.setQuantity(newQuantity);
            target.setSubtotal(newQuantity * product.getPrice());
        }

        cart.recalculateTotal();
        Cart savedCart = cartRepo.save(cart);
        return toCartDTO(savedCart);
    }

    public CartDTO removeItem(Long userId, Long productId) {
        Cart cart = cartRepo.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found for user"));

        boolean removed = cart.getItems().removeIf(item -> item.getProduct().getId().equals(productId));
        if (!removed) {
            throw new ResourceNotFoundException("Product not found in cart");
        }
        cart.recalculateTotal();
        Cart saved = cartRepo.save(cart);
        return toCartDTO(saved);
    }

    public void clearCart(Long userId) {
        Cart cart = cartRepo.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found for user"));
        cart.getItems().clear();
        cart.setTotal(0.0);
        cartRepo.save(cart);
    }
}
