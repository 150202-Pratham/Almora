package almora.almorafinal.DTO;

import almora.almorafinal.Entities.Product;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

/**
 * Request body for product create and update.
 * Keeps the API separate from the Product entity (id, reviews, etc. are not accepted from clients).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductRequest {

    @NotBlank(message = "Name is required")
    private String name;

    @NotNull(message = "Category is required")
    private Product.Category category;

    @NotBlank(message = "Subcategory is required")
    private String subCategory;

    private String brand;

    private List<String> sizes;

    private String color;

    @NotNull(message = "Price is required")
    @Positive(message = "Price must be positive")
    private Double price;

    @Min(value = 0, message = "Stock cannot be negative")
    private Integer stock;

    private String description;

    private List<String> imageUrls;

    private Boolean active;
}
