package almora.almorafinal.Config;

import almora.almorafinal.Entities.Product;
import almora.almorafinal.Repository.ProductRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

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
    private static final int CHUNK_SIZE = 50;

    private final ProductRepository productRepository;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;
    private final CacheManager cacheManager;

    @Override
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

        List<Map<String, Object>> batch = new ArrayList<>();
        for (Map<String, Object> m : data) {
            if (batch.size() >= toCreate) break;

            String name = str(m.get("name"));
            if (name.isBlank()) continue;

            String categoryStr = str(m.get("category"));
            if (!"MEN".equals(categoryStr) && !"WOMEN".equals(categoryStr)) continue;

            double price;
            try {
                price = ((Number) m.get("price")).doubleValue();
            } catch (Exception e) {
                continue;
            }
            if (price <= 0) continue;

            batch.add(m);
        }

        Long maxId = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(id), 0) FROM products", Long.class);
        long nextId = (maxId == null ? 0L : maxId) + 1;

        for (int start = 0; start < batch.size(); start += CHUNK_SIZE) {
            List<Map<String, Object>> chunk = batch.subList(start, Math.min(start + CHUNK_SIZE, batch.size()));
            insertChunk(chunk, nextId + start);
        }

        evictProductCache();
        log.info("{} real products seeded from Myntra dataset.", batch.size());
    }

    /**
     * Inserts one chunk with true multi-row INSERT statements so seeding over a
     * high-latency remote database (TiDB Cloud) finishes in seconds instead of
     * hundreds of round-trip INSERTs.
     */
    private void insertChunk(List<Map<String, Object>> chunk, long firstId) {
        StringBuilder productSql = new StringBuilder(
                "INSERT INTO products (id, active, average_rating, brand, category, color, description, name, price, stock, sub_category) VALUES ");
        List<Object> productArgs = new ArrayList<>();

        StringBuilder sizeSql = new StringBuilder("INSERT INTO product_sizes (product_id, sizes) VALUES ");
        List<Object> sizeArgs = new ArrayList<>();

        StringBuilder imageSql = new StringBuilder("INSERT INTO product_image_urls (product_id, image_urls) VALUES ");
        List<Object> imageArgs = new ArrayList<>();

        boolean firstSize = true;
        boolean firstImage = true;

        for (int i = 0; i < chunk.size(); i++) {
            Map<String, Object> m = chunk.get(i);
            long id = firstId + i;

            if (i > 0) productSql.append(',');
            productSql.append("(?,?,?,?,?,?,?,?,?,?,?)");
            productArgs.add(id);
            productArgs.add(true);
            productArgs.add(null); // average_rating
            productArgs.add(str(m.get("brand")));
            productArgs.add(str(m.get("category")));
            productArgs.add(str(m.get("color")));
            productArgs.add(str(m.get("description")));
            productArgs.add(str(m.get("name")));
            productArgs.add(((Number) m.get("price")).doubleValue());
            productArgs.add(m.get("stock") instanceof Number n ? n.intValue() : 0);
            productArgs.add(str(m.get("subCategory")));

            for (String size : castList(m.get("sizes"))) {
                if (!firstSize) sizeSql.append(',');
                firstSize = false;
                sizeSql.append("(?,?)");
                sizeArgs.add(id);
                sizeArgs.add(size);
            }

            for (String image : castList(m.get("imageUrls"))) {
                if (!firstImage) imageSql.append(',');
                firstImage = false;
                imageSql.append("(?,?)");
                imageArgs.add(id);
                imageArgs.add(image);
            }
        }

        jdbcTemplate.update(productSql.toString(), productArgs.toArray());
        if (!sizeArgs.isEmpty()) jdbcTemplate.update(sizeSql.toString(), sizeArgs.toArray());
        if (!imageArgs.isEmpty()) jdbcTemplate.update(imageSql.toString(), imageArgs.toArray());
    }

    private void evictProductCache() {
        try {
            Cache cache = cacheManager.getCache("products");
            if (cache != null) cache.clear();
        } catch (Exception ex) {
            log.warn("Could not clear products cache after seeding: {}", ex.getMessage());
        }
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
