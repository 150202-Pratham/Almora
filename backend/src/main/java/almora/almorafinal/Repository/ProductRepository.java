package almora.almorafinal.Repository;

import almora.almorafinal.Entities.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProductRepository extends JpaRepository <Product, Long> , JpaSpecificationExecutor<Product> {

    /**
     * Atomic stock decrement: the row is only updated when enough stock is still there.
     * Returns 1 when stock was taken, 0 when the product is missing or out of stock.
     */
    @Modifying(flushAutomatically = true)
    @Query("UPDATE Product p SET p.stock = p.stock - :quantity WHERE p.id = :id AND p.stock >= :quantity")
    int decrementStockIfAvailable(@Param("id") Long id, @Param("quantity") int quantity);

    /**
     * Puts stock back when an order is cancelled. Products without tracked stock stay null.
     */
    @Modifying(flushAutomatically = true)
    @Query("UPDATE Product p SET p.stock = p.stock + :quantity WHERE p.id = :id AND p.stock IS NOT NULL")
    int incrementStock(@Param("id") Long id, @Param("quantity") int quantity);

    /**
     * Returns the ids of products that are referenced by at least one order item.
     * Used by the seeder so it never deletes a product that an order depends on.
     */
    @Query(value = "SELECT DISTINCT product_id FROM order_items WHERE product_id IS NOT NULL", nativeQuery = true)
    List<Long> findReferencedProductIds();
}
