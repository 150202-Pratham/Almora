package almora.almorafinal.Services;

import almora.almorafinal.DTO.PageResponse;
import almora.almorafinal.DTO.ProductDTO;
import almora.almorafinal.DTO.ProductFilterRequest;
import almora.almorafinal.DTO.ProductRequest;
import almora.almorafinal.DTO.ReviewSummaryDTO;
import almora.almorafinal.Entities.Product;
import almora.almorafinal.Repository.ProductRepository;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import almora.almorafinal.specification.ProductSpecification;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ProductService {

    private final ProductRepository repo;
    private final ReviewService reviewService;

    private ProductDTO toDTO(Product product) {
        Double avgRating = reviewService.getAverageRating(product.getId());
        Long reviewCount = reviewService.getReviewCount(product.getId());

        return ProductDTO.builder()
                .id(product.getId())
                .name(product.getName())
                .category(product.getCategory().toString())
                .subCategory(product.getSubCategory())
                .brand(product.getBrand())
                .sizes(product.getSizes() != null ? new ArrayList<>(product.getSizes()) : new ArrayList<>())
                .color(product.getColor())
                .price(product.getPrice())
                .stock(product.getStock())
                .description(product.getDescription())
                .imageUrls(product.getImageUrls() != null ? new ArrayList<>(product.getImageUrls()) : new ArrayList<>())
                .active(product.getActive())
                .averageRating(avgRating)
                .reviewCount(reviewCount)
                .build();
    }

    private ProductDTO toDTO(Product product, ReviewSummaryDTO reviewSummary) {
        Double avgRating = 0.0;
        Long reviewCount = 0L;
        if (reviewSummary != null) {
            avgRating = reviewSummary.getAverageRating();
            reviewCount = reviewSummary.getReviewCount();
        }

        return ProductDTO.builder()
                .id(product.getId())
                .name(product.getName())
                .category(product.getCategory().toString())
                .subCategory(product.getSubCategory())
                .brand(product.getBrand())
                .sizes(product.getSizes() != null ? new ArrayList<>(product.getSizes()) : new ArrayList<>())
                .color(product.getColor())
                .price(product.getPrice())
                .stock(product.getStock())
                .description(product.getDescription())
                .imageUrls(product.getImageUrls() != null ? new ArrayList<>(product.getImageUrls()) : new ArrayList<>())
                .active(product.getActive())
                .averageRating(avgRating)
                .reviewCount(reviewCount)
                .build();
    }

    private Product toEntity(ProductRequest req) {
        return Product.builder()
                .name(req.getName())
                .category(req.getCategory())
                .subCategory(req.getSubCategory())
                .brand(req.getBrand())
                .sizes(req.getSizes())
                .color(req.getColor())
                .price(req.getPrice())
                .stock(req.getStock())
                .description(req.getDescription())
                .imageUrls(req.getImageUrls())
                .active(req.getActive() != null ? req.getActive() : true)
                .build();
    }

    @CacheEvict(value = "products", allEntries = true)
    public ProductDTO addProduct(ProductRequest request) {
        Product saved = repo.save(toEntity(request));
        return toDTO(saved);
    }

    @Transactional(readOnly = true)
    @Cacheable(
            value = "products",
            key = "#request.toString() + '-' + #pageable.toString()"
    )
    public PageResponse<ProductDTO> getAllProducts(ProductFilterRequest request, Pageable pageable) {
        Specification<Product> spec = ProductSpecification.filterProducts(request);
        Page<Product> productPage = repo.findAll(spec, pageable);

        List<Long> productIds = productPage.getContent().stream()
                .map(Product::getId)
                .toList();

        Map<Long, ReviewSummaryDTO> reviewSummaryMap = reviewService.getReviewSummaries(productIds).stream()
                .collect(Collectors.toMap(
                        ReviewSummaryDTO::getProductId,
                        Function.identity()
                ));

        List<ProductDTO> products = productPage.map(
                product -> toDTO(
                        product,
                        reviewSummaryMap.get(product.getId())
                )
        ).getContent();

        return new PageResponse<>(
                products,
                productPage.getNumber(),
                productPage.getSize(),
                productPage.getTotalElements(),
                productPage.getTotalPages(),
                productPage.isFirst(),
                productPage.isLast()
        );
    }

    @Transactional(readOnly = true)
    public ProductDTO getProductById(Long id) {
        Product product = repo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product Not Found with id=" + id));
        return toDTO(product);
    }

    @CacheEvict(value = "products", allEntries = true)
    public ProductDTO upDateProduct(Long id, ProductRequest request) {
        Product existProduct = repo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product Not Found with id=" + id));

        existProduct.setName(request.getName());
        existProduct.setCategory(request.getCategory());
        existProduct.setSubCategory(request.getSubCategory());
        existProduct.setBrand(request.getBrand());
        existProduct.setSizes(request.getSizes());
        existProduct.setPrice(request.getPrice());
        existProduct.setStock(request.getStock());
        existProduct.setActive(request.getActive() != null ? request.getActive() : existProduct.getActive());
        existProduct.setImageUrls(request.getImageUrls());
        existProduct.setDescription(request.getDescription());
        existProduct.setColor(request.getColor());

        Product saved = repo.save(existProduct);
        return toDTO(saved);
    }

    @CacheEvict(value = "products", allEntries = true)
    public void delete(Long id) {
        if (!repo.existsById(id)) {
            throw new ResourceNotFoundException("Product Not Found with id=" + id);
        }
        repo.deleteById(id);
    }
}
