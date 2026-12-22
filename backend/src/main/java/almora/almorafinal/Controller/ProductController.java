package almora.almorafinal.Controller;

import almora.almorafinal.DTO.PageResponse;
import almora.almorafinal.DTO.ProductDTO;
import almora.almorafinal.DTO.ProductFilterRequest;
import almora.almorafinal.Entities.Product;
import almora.almorafinal.Services.ProductService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {
    private final ProductService service;

    @PostMapping
    public ResponseEntity<ProductDTO> addProduct(@Valid @RequestBody Product product) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addProduct(product));
    }

    @GetMapping
    public ResponseEntity<PageResponse<ProductDTO>> getAllProducts(
            @ModelAttribute ProductFilterRequest request,
            Pageable pageable) {
        return ResponseEntity.ok(service.getAllProducts(request, pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProductDTO> getById(@PathVariable Long id) {
        return ResponseEntity.ok(service.getProductById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProductDTO> updateProduct(@PathVariable Long id,
                                                    @Valid @RequestBody Product updatedProduct) {
        return ResponseEntity.ok(service.upDateProduct(id, updatedProduct));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.ok(Map.of("message", "Product deleted successfully"));
    }
}
