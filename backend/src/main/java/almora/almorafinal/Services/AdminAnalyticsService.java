package almora.almorafinal.Services;

import almora.almorafinal.DTO.AdminStatsDTO;
import almora.almorafinal.DTO.ReviewDTO;
import almora.almorafinal.Entities.Order;
import almora.almorafinal.Entities.Product;
import almora.almorafinal.Entities.Review;
import almora.almorafinal.Repository.OrderRepository;
import almora.almorafinal.Repository.ProductRepository;
import almora.almorafinal.Repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminAnalyticsService {

    private final OrderRepository orderRepo;
    private final ProductRepository productRepo;
    private final ReviewRepository reviewRepo;
    private final ReviewService reviewService;

    private static final DateTimeFormatter MONTH_FMT = DateTimeFormatter.ofPattern("yyyy-MM");

    public AdminStatsDTO getStats() {
        List<Order> orders = orderRepo.findAll();
        List<Product> products = productRepo.findAll();
        List<Review> reviews = reviewRepo.findAll();

        // Revenue counts only paid/delivered orders (money actually collected).
        List<Order> paidOrders = orders.stream()
                .filter(o -> o.getStatus() == Order.Status.PAID || o.getStatus() == Order.Status.DELIVERED
                        || o.getStatus() == Order.Status.SHIPPED)
                .toList();

        double totalRevenue = paidOrders.stream().mapToDouble(o -> orderTotal(o)).sum();
        long totalQuantitySold = paidOrders.stream()
                .flatMap(o -> o.getItems() == null ? java.util.stream.Stream.empty() : o.getItems().stream())
                .mapToLong(i -> i.getQuantity())
                .sum();

        long totalOrders = orders.size();
        double avgOrderValue = paidOrders.isEmpty() ? 0.0 : totalRevenue / paidOrders.size();

        Map<String, Long> ordersByStatus = new LinkedHashMap<>();
        for (Order.Status s : Order.Status.values()) {
            ordersByStatus.put(s.name(), 0L);
        }
        for (Order o : orders) {
            String key = o.getStatus() == null ? "UNKNOWN" : o.getStatus().name();
            ordersByStatus.merge(key, 1L, Long::sum);
        }

        // Revenue by month (paid orders only).
        Map<String, double[]> monthAgg = new LinkedHashMap<>();
        for (Order o : paidOrders) {
            LocalDateTime c = o.getCreatedAt();
            if (c == null) continue;
            String key = YearMonth.from(c).format(MONTH_FMT);
            double[] agg = monthAgg.computeIfAbsent(key, k -> new double[]{0.0, 0.0});
            agg[0] += orderTotal(o);
            agg[1] += 1.0;
        }
        List<AdminStatsDTO.MonthlyPoint> revenueByMonth = monthAgg.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> AdminStatsDTO.MonthlyPoint.builder()
                        .month(e.getKey())
                        .revenue(e.getValue()[0])
                        .orders((long) e.getValue()[1])
                        .build())
                .collect(Collectors.toList());

        // Top products by quantity sold (paid orders).
        Map<Long, double[]> prodAgg = new LinkedHashMap<>();
        Map<Long, String> prodName = new LinkedHashMap<>();
        Map<Long, String> prodImage = new LinkedHashMap<>();
        for (Order o : paidOrders) {
            if (o.getItems() == null) continue;
            for (var item : o.getItems()) {
                Product p = item.getProduct();
                if (p == null || p.getId() == null) continue;
                long qty = item.getQuantity();
                double sub = item.getSubtotal();
                double[] agg = prodAgg.computeIfAbsent(p.getId(), k -> new double[]{0.0, 0.0});
                agg[0] += qty;
                agg[1] += sub;
                prodName.putIfAbsent(p.getId(), p.getName());
                if (p.getImageUrls() != null && !p.getImageUrls().isEmpty()) {
                    prodImage.putIfAbsent(p.getId(), p.getImageUrls().get(0));
                }
            }
        }
        List<AdminStatsDTO.TopProduct> topProducts = prodAgg.entrySet().stream()
                .map(e -> AdminStatsDTO.TopProduct.builder()
                        .id(e.getKey())
                        .name(prodName.get(e.getKey()))
                        .image(prodImage.get(e.getKey()))
                        .quantitySold((long) e.getValue()[0])
                        .revenue(e.getValue()[1])
                        .build())
                .sorted(Comparator.comparingLong(AdminStatsDTO.TopProduct::getQuantitySold).reversed())
                .limit(10)
                .collect(Collectors.toList());

        // Category stats (paid orders).
        Map<String, double[]> catAgg = new LinkedHashMap<>();
        for (Order o : paidOrders) {
            if (o.getItems() == null) continue;
            for (var item : o.getItems()) {
                Product p = item.getProduct();
                if (p == null) continue;
                String cat = p.getCategory() == null ? "UNKNOWN" : p.getCategory().name();
                long qty = item.getQuantity();
                double[] agg = catAgg.computeIfAbsent(cat, k -> new double[]{0.0, 0.0, 0.0});
                agg[0] += item.getSubtotal();
                agg[1] += qty;
                agg[2] += 1.0;
            }
        }
        List<AdminStatsDTO.CategoryStat> categoryStats = catAgg.entrySet().stream()
                .map(e -> AdminStatsDTO.CategoryStat.builder()
                        .category(e.getKey())
                        .revenue(e.getValue()[0])
                        .quantity((long) e.getValue()[1])
                        .orders((long) e.getValue()[2])
                        .build())
                .collect(Collectors.toList());

        // Low stock: stock not null and <= 5.
        List<AdminStatsDTO.LowStockProduct> lowStock = products.stream()
                .filter(p -> p.getStock() != null && p.getStock() <= 5)
                .sorted(Comparator.comparingInt(Product::getStock))
                .limit(20)
                .map(p -> AdminStatsDTO.LowStockProduct.builder()
                        .id(p.getId())
                        .name(p.getName())
                        .stock(p.getStock())
                        .build())
                .collect(Collectors.toList());

        // Reviews.
        long totalReviews = reviews.size();
        double avgRating = reviews.isEmpty() ? 0.0
                : reviews.stream().mapToInt(Review::getRating).average().orElse(0.0);
        Map<Integer, Long> ratingDist = new LinkedHashMap<>();
        for (int i = 1; i <= 5; i++) ratingDist.put(i, 0L);
        for (Review r : reviews) {
            int rr = r.getRating();
            if (rr >= 1 && rr <= 5) ratingDist.merge(rr, 1L, Long::sum);
        }

        return AdminStatsDTO.builder()
                .totalProducts(products.size())
                .totalOrders(totalOrders)
                .totalRevenue(totalRevenue)
                .totalQuantitySold(totalQuantitySold)
                .averageOrderValue(avgOrderValue)
                .ordersByStatus(ordersByStatus)
                .revenueByMonth(revenueByMonth)
                .topProducts(topProducts)
                .lowStockProducts(lowStock)
                .categoryStats(categoryStats)
                .totalReviews(totalReviews)
                .averageRating(avgRating)
                .ratingDistribution(ratingDist)
                .build();
    }

    private static double orderTotal(Order o) {
        if (o == null) return 0.0;
        double t = o.getTotalAmount();
        if (t == 0.0) t = o.getTotalPrice();
        return t;
    }

    private static double nz(Double v) { return v == null ? 0.0 : v; }
}
