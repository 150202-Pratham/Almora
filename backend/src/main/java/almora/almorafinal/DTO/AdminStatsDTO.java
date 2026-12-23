package almora.almorafinal.DTO;

import lombok.*;

import java.util.List;
import java.util.Map;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminStatsDTO {

    private long totalProducts;
    private long totalOrders;
    private double totalRevenue;
    private long totalQuantitySold;
    private double averageOrderValue;

    private Map<String, Long> ordersByStatus;

    private List<MonthlyPoint> revenueByMonth;
    private List<TopProduct> topProducts;
    private List<LowStockProduct> lowStockProducts;
    private List<CategoryStat> categoryStats;

    private long totalReviews;
    private double averageRating;
    private Map<Integer, Long> ratingDistribution;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class MonthlyPoint {
        private String month; // "YYYY-MM"
        private double revenue;
        private long orders;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class TopProduct {
        private Long id;
        private String name;
        private String image;
        private long quantitySold;
        private double revenue;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class LowStockProduct {
        private Long id;
        private String name;
        private Integer stock;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CategoryStat {
        private String category;
        private double revenue;
        private long quantity;
        private long orders;
    }
}
