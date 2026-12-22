package almora.almorafinal.DTO;

import almora.almorafinal.Entities.Product;
import lombok.*;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@ToString
public class ProductFilterRequest {

    private Product.Category category ;
    private String subCategory ;
    private String brand ;
    private String color ;
    private Double minPrice ;
    private Double maxPrice ;
    private String keyword ;
    // Same as keyword. The listing API accepts ?search= as the main name.
    private String search ;


}
