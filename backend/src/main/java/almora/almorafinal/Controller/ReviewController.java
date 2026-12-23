package almora.almorafinal.Controller;

import almora.almorafinal.DTO.ReviewCreateRequest;
import almora.almorafinal.DTO.ReviewDTO;
import almora.almorafinal.Services.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RequestMapping("/api/reviews")
@RestController
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping("/addReview")
    public ResponseEntity<ReviewDTO> addReview(@Valid @RequestBody ReviewCreateRequest req) {
        ReviewDTO dto = reviewService.addReview(req);
        return ResponseEntity.status(HttpStatus.CREATED).body(dto);
    }

    @GetMapping("/product/{productId}")
    public ResponseEntity<List<ReviewDTO>> getForProduct(@PathVariable("productId") Long productId) {
        return ResponseEntity.ok(reviewService.getReviewsForProduct(productId));
    }

    @GetMapping("/product/{productId}/summary")
    public ResponseEntity<Map<String, Object>> getSummary(@PathVariable Long productId) {
        Double avg = reviewService.getAverageRating(productId);
        Long cnt = reviewService.getReviewCount(productId);
        return ResponseEntity.ok(Map.of("averageRating", avg, "reviewCount", cnt));
    }

    public record ReplyRequest(String reply) {}

    @GetMapping("/admin/all")
    public ResponseEntity<List<ReviewDTO>> getAllReviews() {
        return ResponseEntity.ok(reviewService.getAllReviews());
    }

    @PutMapping("/admin/{id}/reply")
    public ResponseEntity<ReviewDTO> replyToReview(@PathVariable Long id,
                                                  @RequestBody(required = false) ReplyRequest request) {
        String reply = request == null ? "" : request.reply();
        return ResponseEntity.ok(reviewService.replyToReview(id, reply));
    }
}
