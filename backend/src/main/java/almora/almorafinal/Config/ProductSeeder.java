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
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class ProductSeeder implements CommandLineRunner {

    private static final int TARGET_COUNT = 100;
    private static final int CHUNK_SIZE = 50;
    private static final int DB_CHUNK_SIZE = 100;

    private final ProductRepository productRepository;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;
    private final CacheManager cacheManager;

    @Override
    public void run(String... args) throws Exception {
        InputStream is = new ClassPathResource("data/products.json").getInputStream();
        List<Map<String, Object>> data = objectMapper.readValue(is, new TypeReference<>() {});

        Map<String, List<String>> realImagesByName = new HashMap<>();
        Set<String> catalogNames = new HashSet<>();
        for (Map<String, Object> m : data) {
            String name = str(m.get("name"));
            if (name.isBlank()) continue;
            catalogNames.add(name);
            List<String> imgs = castList(m.get("imageUrls"));
            if (!imgs.isEmpty()) realImagesByName.put(name, imgs);
        }

        Set<Long> referenced = referencedProductIds();
        List<Product> all = productRepository.findAll();
        List<Long> toDelete = new ArrayList<>();
        List<Long> toDeactivate = new ArrayList<>();
        Map<Long, List<String>> imageUpdates = new LinkedHashMap<>();
        Set<String> existingNames = new HashSet<>();
        for (Product p : all) {
            String name = p.getName() == null ? "" : p.getName().trim();
            List<String> imgs = p.getImageUrls();
            if (!catalogNames.contains(name)) {
                // Not part of the catalog anymore: remove it, or hide it when history needs it.
                if (referenced.contains(p.getId())) {
                    toDeactivate.add(p.getId());
                    if (imgs != null && imgs.stream().anyMatch(ProductSeeder::isDummy)) {
                        imageUpdates.put(p.getId(), List.of());
                    }
                } else {
                    toDelete.add(p.getId());
                }
                continue;
            }
            existingNames.add(name);
            boolean needsImageFix = imgs == null || imgs.isEmpty()
                    || imgs.stream().anyMatch(ProductSeeder::isDummy);
            if (!needsImageFix) continue;
            List<String> target = realImagesByName.getOrDefault(name, List.of());
            if (target.isEmpty() && (imgs == null || imgs.isEmpty())) continue;
            imageUpdates.put(p.getId(), target);
        }
        if (!toDelete.isEmpty()) {
            deleteProducts(toDelete);
            log.info("Removed {} products outside the catalog.", toDelete.size());
        }
        if (!toDeactivate.isEmpty()) {
            deactivate(toDeactivate);
            log.info("Deactivated {} products still referenced by orders, carts or reviews.", toDeactivate.size());
        }
        if (!imageUpdates.isEmpty()) {
            replaceImages(imageUpdates);
            log.info("Updated images for {} products.", imageUpdates.size());
        }
        if (!toDelete.isEmpty() || !toDeactivate.isEmpty() || !imageUpdates.isEmpty()) {
            evictProductCache();
        }

        long existing = productRepository.count();
        if (existing >= TARGET_COUNT) {
            log.info("Product seed skipped. Already have {} products.", existing);
            return;
        }

        int toCreate = TARGET_COUNT - (int) existing;
        List<Map<String, Object>> batch = new ArrayList<>();
        for (Map<String, Object> m : data) {
            if (batch.size() >= toCreate) break;

            String name = str(m.get("name"));
            if (name.isBlank() || existingNames.contains(name)) continue;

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
        if (batch.isEmpty()) {
            log.info("Product seed skipped. All catalog products already exist.");
            return;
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

    private static boolean isDummy(String url) {
        if (url == null) return false;
        String v = url.toLowerCase();
        return v.contains("picsum.photos") || v.contains("example.com");
    }

    /** Product ids that orders, carts or reviews point at. Those rows must stay. */
    private Set<Long> referencedProductIds() {
        Set<Long> ids = new HashSet<>(productRepository.findReferencedProductIds());
        ids.addAll(jdbcTemplate.queryForList(
                "SELECT DISTINCT product_id FROM cart_items WHERE product_id IS NOT NULL", Long.class));
        ids.addAll(jdbcTemplate.queryForList(
                "SELECT DISTINCT product_id FROM reviews WHERE product_id IS NOT NULL", Long.class));
        return ids;
    }

    private void deleteProducts(List<Long> ids) {
        for (int start = 0; start < ids.size(); start += DB_CHUNK_SIZE) {
            List<Long> chunk = ids.subList(start, Math.min(start + DB_CHUNK_SIZE, ids.size()));
            String placeholders = String.join(",", Collections.nCopies(chunk.size(), "?"));
            Object[] args = chunk.toArray();
            jdbcTemplate.update("DELETE FROM product_image_urls WHERE product_id IN (" + placeholders + ")", args);
            jdbcTemplate.update("DELETE FROM product_sizes WHERE product_id IN (" + placeholders + ")", args);
            jdbcTemplate.update("DELETE FROM products WHERE id IN (" + placeholders + ")", args);
        }
    }

    private void deactivate(List<Long> ids) {
        for (int start = 0; start < ids.size(); start += DB_CHUNK_SIZE) {
            List<Long> chunk = ids.subList(start, Math.min(start + DB_CHUNK_SIZE, ids.size()));
            String placeholders = String.join(",", Collections.nCopies(chunk.size(), "?"));
            jdbcTemplate.update("UPDATE products SET active = false WHERE id IN (" + placeholders + ")", chunk.toArray());
        }
    }

    /**
     * Replaces the image rows of existing products in batches, so a repair over a
     * high-latency remote database takes a few statements instead of one per product.
     */
    private void replaceImages(Map<Long, List<String>> updates) {
        List<Map.Entry<Long, List<String>>> entries = new ArrayList<>(updates.entrySet());
        for (int start = 0; start < entries.size(); start += DB_CHUNK_SIZE) {
            List<Map.Entry<Long, List<String>>> chunk = entries.subList(start, Math.min(start + DB_CHUNK_SIZE, entries.size()));

            String placeholders = String.join(",", Collections.nCopies(chunk.size(), "?"));
            List<Object> ids = new ArrayList<>();
            for (Map.Entry<Long, List<String>> e : chunk) ids.add(e.getKey());
            jdbcTemplate.update("DELETE FROM product_image_urls WHERE product_id IN (" + placeholders + ")", ids.toArray());

            StringBuilder imageSql = new StringBuilder("INSERT INTO product_image_urls (product_id, image_urls) VALUES ");
            List<Object> imageArgs = new ArrayList<>();
            boolean firstImage = true;
            for (Map.Entry<Long, List<String>> e : chunk) {
                for (String image : e.getValue()) {
                    if (!firstImage) imageSql.append(',');
                    firstImage = false;
                    imageSql.append("(?,?)");
                    imageArgs.add(e.getKey());
                    imageArgs.add(image);
                }
            }
            if (!imageArgs.isEmpty()) {
                jdbcTemplate.update(imageSql.toString(), imageArgs.toArray());
            }
        }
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
