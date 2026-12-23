package almora.almorafinal.Config;

import almora.almorafinal.Entities.Product;
import almora.almorafinal.Repository.ProductRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class ProductSeeder implements CommandLineRunner {

    private static final int TARGET_COUNT = 500;

    private final ProductRepository productRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        Set<Long> referenced = new HashSet<>(productRepository.findReferencedProductIds());

        // Clean up legacy mock products (example.com images).
        List<Product> all = productRepository.findAll();
        int removed = 0;
        int fixed = 0;
        for (Product p : all) {
            List<String> imgs = p.getImageUrls();
            boolean isMock = imgs != null && imgs.stream().anyMatch(u -> u != null && u.contains("example.com"));
            if (!isMock) continue;

            if (referenced.contains(p.getId())) {
                // Keep it (orders depend on it) but fix the broken image URL.
                List<String> newImgs = List.of(
                        "https://picsum.photos/seed/" + p.getId() + "/400/550",
                        "https://picsum.photos/seed/" + p.getId() + "b/400/550");
                p.setImageUrls(new ArrayList<>(newImgs));
                productRepository.save(p);
                fixed++;
            } else {
                productRepository.delete(p);
                removed++;
            }
        }
        if (removed > 0) log.info("Removed {} unreferenced mock products.", removed);
        if (fixed > 0) log.info("Fixed image URLs for {} referenced mock products.", fixed);

        long existing = productRepository.count();
        if (existing >= TARGET_COUNT) {
            log.info("Product seed skipped. Already have {} products.", existing);
            return;
        }

        int toCreate = TARGET_COUNT - (int) existing;
        InputStream is = new ClassPathResource("data/products.json").getInputStream();
        List<Map<String, Object>> data = objectMapper.readValue(is, new TypeReference<>() {});

        List<Product> batch = new ArrayList<>();
        for (Map<String, Object> m : data) {
            if (batch.size() >= toCreate) break;

            String name = str(m.get("name"));
            if (name.isBlank()) continue;

            String categoryStr = str(m.get("category"));
            Product.Category category;
            try {
                category = Product.Category.valueOf(categoryStr);
            } catch (IllegalArgumentException e) {
                continue;
            }

            double price;
            try {
                price = ((Number) m.get("price")).doubleValue();
            } catch (Exception e) {
                continue;
            }
            if (price <= 0) continue;

            List<String> sizes = castList(m.get("sizes"));
            List<String> images = castList(m.get("imageUrls"));

            Product product = Product.builder()
                    .name(name)
                    .category(category)
                    .subCategory(str(m.get("subCategory")))
                    .brand(str(m.get("brand")))
                    .sizes(sizes)
                    .color(str(m.get("color")))
                    .price(price)
                    .stock(((Number) m.get("stock")).intValue())
                    .description(str(m.get("description")))
                    .imageUrls(images)
                    .active(true)
                    .build();
            batch.add(product);
        }

        productRepository.saveAll(batch);
        log.info("{} real products seeded from Myntra dataset.", batch.size());
    }

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o).trim();
    }

    @SuppressWarnings("unchecked")
    private static List<String> castList(Object o) {
        if (o instanceof List<?> list) {
            List<String> out = new ArrayList<>();
            for (Object e : list) out.add(String.valueOf(e));
            return out;
        }
        return new ArrayList<>();
    }
}