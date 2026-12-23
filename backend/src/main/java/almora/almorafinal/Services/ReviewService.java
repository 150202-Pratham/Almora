package almora.almorafinal.Services;

import almora.almorafinal.DTO.ReviewCreateRequest;
import almora.almorafinal.DTO.ReviewDTO;
import almora.almorafinal.DTO.ReviewSummaryDTO;
import almora.almorafinal.Entities.Product;
import almora.almorafinal.Entities.Review;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Repository.ProductRepository;
import almora.almorafinal.Repository.ReviewRepository;
import almora.almorafinal.Repository.UserRepository;
import almora.almorafinal.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    public ReviewDTO addReview(ReviewCreateRequest req) {
        Product product = productRepository.findById(req.getProductId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id=" + req.getProductId()));
        User user = userRepository.findById(req.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id=" + req.getUserId()));

        Review review = Review.builder()
                .product(product)
                .user(user)
                .rating(req.getRating())
                .comment(req.getComment())
                .createdAt(LocalDateTime.now())
                .build();

        Review saved = reviewRepository.save(review);
        return toDTO(saved);
    }

    @Transactional(readOnly = true)
    public List<ReviewSummaryDTO> getReviewSummaries(List<Long> productIds) {
        if (productIds == null || productIds.isEmpty()) {
            return List.of();
        }
        return reviewRepository.getReviewSummaries(productIds);
    }

    @Transactional(readOnly = true)
    public List<ReviewDTO> getReviewsForProduct(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id=" + productId));
        return reviewRepository.findByProductOrderByCreatedAtDesc(product)
                .stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Double getAverageRating(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id=" + productId));
        Double avg = reviewRepository.findAverageRatingByProduct(product);
        return avg == null ? 0.0 : avg;
    }

    @Transactional(readOnly = true)
    public Long getReviewCount(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id=" + productId));
        Long cnt = reviewRepository.countByProduct(product);
        return cnt == null ? 0L : cnt;
    }

    private ReviewDTO toDTO(Review r) {
        Product p = r.getProduct();
        return ReviewDTO.builder()
                .id(r.getId())
                .productId(p != null ? p.getId() : null)
                .productName(p != null ? p.getName() : null)
                .userId(r.getUser().getId())
                .userName(r.getUser().getName())
                .rating(r.getRating())
                .comment(r.getComment())
                .createdAt(r.getCreatedAt())
                .adminReply(r.getAdminReply())
                .repliedAt(r.getRepliedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public List<ReviewDTO> getAllReviews() {
        return reviewRepository.findAll().stream()
                .sorted((a, b) -> {
                    LocalDateTime ca = a.getCreatedAt();
                    LocalDateTime cb = b.getCreatedAt();
                    if (ca == null && cb == null) return 0;
                    if (ca == null) return 1;
                    if (cb == null) return -1;
                    return cb.compareTo(ca);
                })
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    public ReviewDTO replyToReview(Long reviewId, String reply) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found with id=" + reviewId));
        String trimmed = reply == null ? "" : reply.trim();
        review.setAdminReply(trimmed.isEmpty() ? null : trimmed);
        review.setRepliedAt(trimmed.isEmpty() ? null : LocalDateTime.now());
        return toDTO(reviewRepository.save(review));
    }
}
