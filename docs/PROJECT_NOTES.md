# Almora - Project Notes

This file records each improvement task: what changed, how to test it, why it matters, an interview answer, and claims to avoid.

---

## Task 1 - Stateless JWT + USER / ADMIN roles

### Files changed

| File | Change |
|---|---|
| `backend/pom.xml` | Replaced `spring-security-crypto` with `spring-boot-starter-security`. Added `jjwt-api`, `jjwt-impl`, `jjwt-jackson` `0.12.6`. |
| `backend/src/main/resources/application.properties` | Added `app.jwt.secret=${JWT_SECRET:}` and `app.jwt.expiration-ms=${JWT_EXPIRATION_MS:86400000}`. |
| `backend/src/main/java/almora/almorafinal/Entities/User.java` | Added `Role { USER, ADMIN }` enum and `role` field (default `USER`, string column, SQL default `'USER'` so existing rows get `USER`). |
| `backend/src/main/java/almora/almorafinal/DTO/UserDTO.java` | Added read-only `role` field. |
| `backend/src/main/java/almora/almorafinal/Services/UserService.java` | `toDTO` now copies `role`. |
| `backend/src/main/java/almora/almorafinal/Config/JwtService.java` | New. Creates and verifies HS256 JWTs. Subject = email, claims = `uid`, `role`. Fails at startup if `JWT_SECRET` is missing or shorter than 32 characters. |
| `backend/src/main/java/almora/almorafinal/Config/JwtAuthFilter.java` | New. Reads `Authorization: Bearer <token>`, verifies it, sets `ROLE_<role>` in the security context. Invalid tokens are ignored. |
| `backend/src/main/java/almora/almorafinal/Config/SecurityConfig.java` | Stateless `SecurityFilterChain`, CSRF off, CORS on, JWT filter added, JSON 401/403 bodies. Public: `GET /api/products/**`, `/api/auth/**`, `/api/users/register`. ADMIN only: `POST/PUT/DELETE /api/products/**`, `/api/orders/admin/**`. Other existing endpoints stay open for now. |
| `backend/src/main/java/almora/almorafinal/Controller/AuthController.java` | Login now returns `token`, `tokenType: "Bearer"`, and `user` (with `role`). |
| `backend/src/main/java/almora/almorafinal/Services/OrderService.java` | Added `getAllOrders()` and `updateStatusAsAdmin(orderId, status)`. |
| `backend/src/main/java/almora/almorafinal/Controller/OrderController.java` | Added ADMIN endpoints `GET /api/orders/admin/all` and `PUT /api/orders/admin/{id}/status?status=...`. |
| `backend/src/test/java/almora/almorafinal/ApiControllersWebMvcTest.java` | Disabled security filters for pure controller tests, mocked `JwtService`, fixed an old `getOrderById` stub that no longer matched the service signature. |
| `backend/src/test/java/almora/almorafinal/SecurityRulesTest.java` | New. Covers 401 / 403 / 200 for product writes, public product reads, admin order endpoints, invalid token, and login token response. |
| `frontend/src/api/authService.js` | Login now stores `token` in `localStorage` (the existing axios interceptor already sends it). |
| `frontend/src/context/AuthContext.jsx` | Updated the session comment. |
| `backend/.env` | Added a local dev `JWT_SECRET` (64 hex characters). The file is git-ignored. |
| `backend/.env.example` | New. Lists required env vars with placeholder values. |

### Setup before running

1. Add `JWT_SECRET` to `backend/.env` (or the environment). It must be at least 32 characters. Example:
   ```
   JWT_SECRET=change-this-to-a-long-random-string-32plus-chars
   ```
2. Optional: `JWT_EXPIRATION_MS` (default `86400000` = 24 hours).
3. Restart the backend. `ddl-auto=update` adds the `users.role` column and existing users get `USER`.
4. Promote an admin directly in MySQL. There is no self-promotion endpoint:
   ```sql
   UPDATE users SET role = 'ADMIN' WHERE email = 'admin@example.com';
   ```
5. Log in again after any role change. The role is inside the token.

### Test steps (curl)

Replace `admin@example.com` / `user@example.com` and passwords with real accounts. Use JSON, and on Postman use the Authorization tab -> Bearer Token with the token value.

**1. Login as a normal user: get a token.**
```bash
curl -i -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secret123"}'
```
Expected: `200 OK`, body has `"token": "..."`, `"tokenType": "Bearer"`, and `"user": { ..., "role": "USER" }`. No `password` field.

```bash
USER_TOKEN=<paste token>
```

**2. Login as an admin (after the SQL update).**
```bash
curl -i -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"secret123"}'
```
Expected: `200 OK`, `"user": { ..., "role": "ADMIN" }`.

```bash
ADMIN_TOKEN=<paste token>
```

**3. Public product read still works without a token.**
```bash
curl -i "http://localhost:8081/api/products?page=0&size=5"
```
Expected: `200 OK`, product page JSON.

**4. Product create without a token.**
```bash
curl -i -X POST http://localhost:8081/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Shirt","category":"MEN","subCategory":"Shirt","price":999,"stock":10,"description":"test","imageUrls":[]}'
```
Expected: `401 Unauthorized`, JSON: `{"status":401,"error":"Authentication required","message":"Authentication required","timestamp":"..."}`.

**5. Product create with a USER token.**
```bash
curl -i -X POST http://localhost:8081/api/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"name":"Test Shirt","category":"MEN","subCategory":"Shirt","price":999,"stock":10,"description":"test","imageUrls":[]}'
```
Expected: `403 Forbidden`, JSON: `{"status":403,"error":"Forbidden","message":"Forbidden","timestamp":"..."}`.

**6. Product create with an ADMIN token.**
```bash
curl -i -X POST http://localhost:8081/api/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"name":"Test Shirt","category":"MEN","subCategory":"Shirt","price":999,"stock":10,"description":"test","imageUrls":[]}'
```
Expected: `201 Created`, product JSON with an `id`. Save the id as `PRODUCT_ID`.

**7. Product update and delete as USER vs ADMIN.**
```bash
# USER -> 403
curl -i -X PUT http://localhost:8081/api/products/$PRODUCT_ID \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"name":"Updated Shirt","category":"MEN","subCategory":"Shirt","price":1099,"stock":8,"description":"test","imageUrls":[]}'

# ADMIN -> 200
curl -i -X PUT http://localhost:8081/api/products/$PRODUCT_ID \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"name":"Updated Shirt","category":"MEN","subCategory":"Shirt","price":1099,"stock":8,"description":"test","imageUrls":[]}'

# USER -> 403, ADMIN -> 200
curl -i -X DELETE http://localhost:8081/api/products/$PRODUCT_ID -H "Authorization: Bearer $USER_TOKEN"
curl -i -X DELETE http://localhost:8081/api/products/$PRODUCT_ID -H "Authorization: Bearer $ADMIN_TOKEN"
```
Expected: `403` for USER, `200` and `{"message":"Product deleted successfully"}` for ADMIN.

**8. View all orders.**
```bash
curl -i http://localhost:8081/api/orders/admin/all
curl -i http://localhost:8081/api/orders/admin/all -H "Authorization: Bearer $USER_TOKEN"
curl -i http://localhost:8081/api/orders/admin/all -H "Authorization: Bearer $ADMIN_TOKEN"
```
Expected: `401`, `403`, `200` (JSON list of orders). Use an order id from the list as `ORDER_ID`.

**9. Admin order status update.**
```bash
curl -i -X PUT "http://localhost:8081/api/orders/admin/$ORDER_ID/status?status=SHIPPED" \
  -H "Authorization: Bearer $USER_TOKEN"

curl -i -X PUT "http://localhost:8081/api/orders/admin/$ORDER_ID/status?status=SHIPPED" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```
Expected: `403` for USER; `200` and `{"message":"Order status updated","status":"SHIPPED"}` for ADMIN.

**10. Bad or tampered token.**
```bash
curl -i http://localhost:8081/api/orders/admin/all -H "Authorization: Bearer not-a-real-token"
```
Expected: `401 Unauthorized` (the token is ignored and the endpoint requires authentication).

### Why this matters

Before this change, every endpoint was anonymous, so any visitor could create, edit, or delete products. Now the server issues a signed JWT at login and checks it on each request without storing server-side sessions. Admin-only actions return 401 for missing or invalid tokens and 403 for normal users.

### 60-second spoken interview answer

"I added stateless authentication with Spring Security and JWTs. When a user logs in, the server verifies the BCrypt password and signs an HS256 token with a secret from the environment. The token holds the user id, email, and role, and expires after 24 hours. A small filter reads the Bearer token on each request and sets the Spring Security context. The security filter chain is stateless, so there is no HTTP session. I kept login, registration, and product reads public, and I locked product create, update, and delete plus the admin order endpoints to the ADMIN role. Missing or invalid tokens get a 401, and logged-in users without the role get a 403. I tested these rules with MockMvc: public read, 401, 403, and 200 for admin. The secret is never in code, and the app fails fast if it is missing or too short."

### Follow-up questions

**Q1: Why JWT instead of server sessions?**
A: JWT keeps the API stateless, so any backend instance can verify a request without shared session storage. The trade-off is that logout and revocation are harder: removing the token from the browser does not invalidate it on the server, so it stays valid until it expires. For this project I use a 24-hour expiry and client-side logout. A production system would add short-lived access tokens with refresh tokens or a revocation list.

**Q2: What is the difference between 401 and 403 here?**
A: 401 means the request has no valid identity: no token, an expired token, or a bad signature. The authentication entry point returns it. 403 means the server knows who you are, but your role is not allowed to do this action, for example a USER calling product create. The access denied handler returns it. Both use the same JSON error shape as the global exception handler.

**Q3: Where does the role come from, and what happens when you change it?**
A: The role is stored on the `users` table and copied into the token as a claim at login. The filter trusts the signed claim, so it makes no database call per request. The cost is that a role change is not visible until the user logs in again and gets a new token. New registrations always get `USER` because the register request has no role field. To create the first admin, I run a SQL update on the database deliberately, so no public endpoint can promote a user.

### What NOT to claim

- Do not say "all endpoints are secured". Only product writes and `/api/orders/admin/**` require ADMIN right now. Other endpoints still use the old email-based checks.
- Do not say logout or token revocation works on the server. Logout only removes the token from browser storage; the token remains valid until it expires.
- Do not say a role change applies immediately. The role comes from the token claim, so the user must log in again.
- Do not say refresh tokens, token rotation, or secure password reset are implemented. They are not.
- Do not say the admin order status endpoint enforces lifecycle transitions or restores stock. Task 4 will add that.
- Do not say it handles high concurrency or scales to millions of users.

### Verification done

- Command: `cd backend && ./mvnw -Dmaven.compiler.proc=full -Dtest=ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest test`
- Result: 19 tests run, 0 failures, 0 errors.
- Note: Maven on this machine runs JDK 24, and Lombok needs `-Dmaven.compiler.proc=full` on JDK 23+. This is a local build flag, not a code change from Task 1.
- Live check on this machine (backend on port 8081, MySQL connected, `JWT_SECRET` loaded from `backend/.env`):
  - `GET /api/products?page=0&size=2` -> 200
  - `POST /api/products` with no token -> 401
  - Register + login a temporary user -> 201 / 200, response has `token`, `tokenType: Bearer`, `role: USER`
  - `POST /api/products` with USER token -> 403
  - `GET /api/orders/admin/all` with no token / USER token / bad token -> 401 / 403 / 401
  - After setting that temporary user to `ADMIN`, login again -> `role: ADMIN`; create product -> 201, update -> 200, list all orders -> 200, delete product -> 200
  - Temporary test user and test product were deleted after the check. No real data was changed.
- The admin order status update endpoint was covered by `SecurityRulesTest` (403 for USER, 200 for ADMIN), not by a live curl call.

---

## Task 2 - Product listing: pagination, sorting, search, category filter, DB indexes

### Files changed

| File | Change |
|---|---|
| `backend/src/main/java/almora/almorafinal/Entities/Product.java` | Added `@Table(indexes = ...)` with 5 indexes: `idx_products_category (category)`, `idx_products_category_subcategory (category, sub_category)`, `idx_products_price (price)`, `idx_products_brand (brand)`, `idx_products_active (active)`. |
| `backend/src/main/java/almora/almorafinal/DTO/ProductFilterRequest.java` | Added `search` field. The old `keyword` field stays as an alias. |
| `backend/src/main/java/almora/almorafinal/specification/ProductSpecification.java` | Search now reads `search` first, then falls back to `keyword`. Same case-insensitive "contains" match on product name. |
| `backend/src/test/java/almora/almorafinal/ApiControllersWebMvcTest.java` | New test `productListBindsPagingSearchCategoryAndSort`. It checks that `page`, `size`, `search`, `category`, and `sort=price,desc` bind correctly and reach `ProductService`. |
| `docs/PROJECT_NOTES.md` | This Task 2 section. |

No controller or service change was needed. `ProductController` already uses `Pageable` + `@ModelAttribute ProductFilterRequest`, and `ProductService` already uses `ProductSpecification` with `repo.findAll(spec, pageable)`. The frontend already sends `page`, `size`, `sort`, `category`, and `keyword`; `keyword` still works.

### Query parameters

`GET /api/products` (public, no token needed)

| Param | Example | Meaning |
|---|---|---|
| `page` | `0` | Page number. Starts at 0. Default 0. |
| `size` | `12` | Items per page. Default 20. |
| `search` | `shirt` | Case-insensitive "contains" match on product name. `keyword` also works. |
| `category` | `MEN` | `MEN` or `WOMEN`. Omit for both. |
| `sort` | `price,desc` | `field,direction`. Direction is `asc` or `desc`. You can repeat `sort` for more fields. |
| Other filters | `subCategory`, `brand`, `color`, `minPrice`, `maxPrice` | Already existed; still work. |

### Test steps (curl)

**1. Paging and sorting.**
```bash
curl -s "http://localhost:8081/api/products?page=0&size=2&sort=price,asc"
```
Expected: `200 OK`. JSON has `content` with 2 products, and prices in ascending order. `page: 0`, `size: 2`, `totalElements: 500` (or your current count), `totalPages`, `first: true`.

**2. Search.**
```bash
curl -s "http://localhost:8081/api/products?search=shirt&size=3"
```
Expected: `200 OK`. Product names contain "shirt" (any case). On this DB: `totalElements: 70`, `totalPages: 24`. The same call with `?keyword=shirt` returns the same result.

**3. Category plus sort plus paging.**
```bash
curl -s "http://localhost:8081/api/products?category=MEN&sort=price,desc&page=0&size=3"
```
Expected: `200 OK`. 3 products, all `"category":"MEN"`, prices in descending order. On this DB: `totalElements: 249`.

**4. Combined search and category.**
```bash
curl -s "http://localhost:8081/api/products?search=shirt&category=MEN&size=5"
```
Expected: `200 OK`. Only MEN products with "shirt" in the name.

**5. Page 1.**
```bash
curl -s "http://localhost:8081/api/products?page=1&size=2"
```
Expected: `200 OK`, `page: 1`, `first: false`, and different products from page 0.

**6. Check indexes in MySQL.**
```sql
SELECT index_name, column_name
FROM information_schema.statistics
WHERE table_schema = DATABASE() AND table_name = 'products'
ORDER BY index_name, seq_in_index;
```
Expected: the 5 `idx_products_*` indexes above exist. They are created by `ddl-auto=update` on startup with no manual SQL.

### Why this matters

The list endpoint already returned pages, but the public API name for search is now `search` as required, and the old `keyword` still works so the frontend does not break. The database indexes help MySQL find rows by category, brand, price, and active flag without reading the whole table. Sorting and paging happen in the database through `Pageable`, not in memory.

Note: `LIKE '%shirt%'` cannot use a normal index, so search still scans rows. The indexes help category and price filters and sorting, not the contains-search.

### 60-second spoken interview answer

"I use Spring Data JPA with `Pageable` and a JPA `Specification` for product listing. The client sends `page`, `size`, `search`, `category`, and `sort`. The controller binds `Pageable` automatically and binds the filters into a request object. The specification builds only the predicates that are present: category equals, price range, brand, and a case-insensitive `LIKE` on the name for search. `findAll(spec, pageable)` runs one query for the page and one count query, and returns a stable page response with content, page, size, total elements, total pages, first and last flags. I added database indexes on category, category plus subcategory, price, brand, and active with `@Table(indexes)`, so Hibernate creates them on startup in dev. I tested parameter binding and sorting with MockMvc and checked the live endpoint and the indexes in MySQL. I am careful to say that leading-wildcard search cannot use a B-tree index; that would need a full-text index."

### Follow-up questions

**Q1: Why use Specification instead of many repository methods?**
A: The filters are optional and can combine in many ways. With Specification I build one query from only the non-empty filters, so I avoid a method for each combination. If the query gets complex, I could switch to a dedicated `@Query` for hot paths.

**Q2: How does sorting stay safe?**
A: Spring Data `Pageable` only sorts on entity property names. An unknown property throws an error instead of being inserted into SQL, so it is not SQL injection. The trade-off is that a bad `sort` value from a client can cause a server error now; a production version should validate the allowed sort fields and return a 400.

**Q3: Why these indexes, and what do they not help?**
A: `category`, `(category, sub_category)`, `price`, `brand`, and `active` cover the common filters and sorts. The composite index helps a category filter with a subcategory filter because MySQL can use the leftmost prefix. A `LIKE '%text%'` search cannot use a normal B-tree index, so search on a large table would need a FULLTEXT index or an external search tool. Indexes also make writes a little slower, so I did not index every column.

### What NOT to claim

- Do not say search uses an index or is fast at large scale. Leading-wildcard `LIKE` scans rows.
- Do not say invalid `sort` values return 400. They are not validated yet and can cause a 500 error.
- Do not say Redis caching is active in this environment. Redis was not reachable at startup, so the app fell back to the database.
- Do not say the listing was built from scratch. Paging, sorting, and the Specification already existed; this task added the `search` name, kept `keyword`, added indexes, and added a binding test.
- Do not say indexes were tuned by a benchmark. I checked that they exist, not query timing.

### Verification done

- Focused tests: `cd backend && ./mvnw -Dmaven.compiler.proc=full -Dtest=ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest test` -> 20 tests run, 0 failures, 0 errors, BUILD SUCCESS.
- Live check: started the backend on port 8082 because port 8081 was already in use by another running instance. Against MySQL:
  - `GET /api/products?page=0&size=2&sort=price,asc` -> 200, prices ascending.
  - `GET /api/products?search=shirt&size=3` -> 200, names with "Shirt"/"T-Shirt", `totalElements: 70`, `totalPages: 24`.
  - `GET /api/products?keyword=shirt&size=3` -> same result (`totalElements: 70`).
  - `GET /api/products?category=MEN&sort=price,desc&page=0&size=3` -> 200, all MEN, prices 4998, 4997, 4984, `totalElements: 249`.
  - `GET /api/products?page=1&size=2` -> 200, `page: 1`, `size: 2`, `totalElements: 500`, `first: false`.
  - `GET /api/products?search=shirt&category=MEN&size=5` -> 200, only MEN shirt products.
- MySQL index check: `information_schema.statistics` shows `idx_products_active`, `idx_products_brand`, `idx_products_category`, `idx_products_category_subcategory`, `idx_products_price` (plus indexes that already existed: `idx_products_category_brand`, `idx_products_category_brand_price`).
- I did not edit the frontend. It still sends `keyword`, which is supported.


---

## Task 3 - Atomic stock update + @Transactional order placement

### Files changed

| File | Change |
|---|---|
| `backend/src/main/java/almora/almorafinal/Repository/ProductRepository.java` | Added `decrementStockIfAvailable(Long id, int quantity)` with `@Modifying` and `@Query("UPDATE Product p SET p.stock = p.stock - :quantity WHERE p.id = :id AND p.stock >= :quantity")`. It returns the number of updated rows (1 = stock taken, 0 = missing product or not enough stock). |
| `backend/src/main/java/almora/almorafinal/Services/OrderService.java` | `placeOrder` now uses the conditional update. If it returns 0, it throws `BadRequestException("Insufficient stock for product: ...")`, which rolls back the whole transaction. Removed the old read-then-write `product.setStock(...)` + `productRepo.save(product)`. Added an explicit `@Transactional` on `placeOrder` (the class already had it). |
| `backend/src/test/java/almora/almorafinal/OrderServiceTest.java` | New. 3 unit tests with Mockito: atomic update + cart clear, 0 rows throws and skips order/cart/email, null stock skips the update. |
| `docs/PROJECT_NOTES.md` | This Task 3 section. |

No entity change, no `@Version`, no pessimistic lock. The database does the check and the decrement in one statement, so two orders cannot both take the last item.

### How it works

1. `placeOrder` is one transaction (`@Transactional`).
2. For each cart item with a non-null stock, it runs:
   `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`
3. MySQL locks the row for the update. If stock is enough, one row changes and the order continues. If another order already took the stock, the condition fails, 0 rows change, and the service throws `BadRequestException`.
4. `BadRequestException` is a runtime exception, so Spring rolls back the transaction. Earlier decrements in the same order and the new order row are undone. The cart is not cleared.
5. After all items pass, the order is saved, the cart is cleared, and the confirmation email is sent.
6. Products with `stock == null` keep the old behavior (no stock tracking, update skipped).

### Test steps (curl)

Use a test product with `stock = 5` and a test user.

**1. Add 2 items and place an order.**
```bash
curl -s -X POST "http://localhost:8081/api/cart/add?email=user@example.com&productId=PRODUCT_ID&quantity=2"
curl -s -X POST http://localhost:8081/api/orders/place \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","shippingAddress":"123 Main St","paymentMethod":"cod"}'
```
Expected: cart add `200`; place order `201`, `"message":"Order placed successfully"`, `"status":"PENDING"`. Product `GET /api/products/PRODUCT_ID` now shows `stock` = 3. Cart shows `items: []` and `total: 0.0`.

**2. Out-of-stock case.**
Add 3 items to the cart while stock is 3 (`200`). Then lower the stock in MySQL to 1 (to simulate another buyer taking stock):
```sql
UPDATE products SET stock = 1 WHERE id = PRODUCT_ID;
```
Place the order again with the same POST.
Expected: `400`, JSON `{"status":400,"error":"Insufficient stock for product: <name>",...}`. Product `stock` stays 1. Cart still has the item with `quantity: 3`. No new order is created.

**3. Check the generated SQL (optional).**
In backend logs with `spring.jpa.show-sql=true`, the stock change is an `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`, not a `SELECT` followed by `UPDATE`.

### Why this matters

The old code read stock in Java, checked it, and wrote a new value. Two orders at the same time could both read "1 left" and both succeed, selling one item twice. Now the check and the decrement happen in one conditional SQL statement, so only one order can win the last item. The `@Transactional` boundary means a failed item does not leave half an order or half-reduced stock.

### 60-second spoken interview answer

"When an order is placed, stock must not oversell. The old code read the product, checked stock in Java, then saved a new number. Under two concurrent orders both could read one item left and both succeed. I replaced that with one conditional update: `UPDATE product SET stock = stock - :qty WHERE id = :id AND stock >= :qty`, and I check the affected row count. One row means the item was reserved; zero rows means out of stock, so I throw a runtime exception. The whole `placeOrder` method is `@Transactional`, so if any item fails, the earlier stock changes, the order, and the cart clear are rolled back. I did not use `@Version` or pessimistic locks, because the single conditional update is enough for a simple stock counter. I tested it with unit tests and with a live run against MySQL: stock went from 5 to 3 on a valid order, and an order with stock lowered to 1 returned 400 and left stock and cart unchanged."

### Follow-up questions

**Q1: Why not `@Version` optimistic locking?**
A: `@Version` would also prevent lost updates, but it needs a version column and a retry path when two orders touch the same product or the same cart. The conditional update is simpler here and does the check and write in one statement. If an order updates several rows in a fixed order, deadlocks are still possible under heavy concurrency; a production system would add retry on deadlock.

**Q2: Why does the update check `stock >= :qty` instead of just subtracting?**
A: Without the condition, stock could go negative when two orders race. The condition makes MySQL update the row only if enough stock is still there at update time. The row lock held by MySQL during the update makes the check and the subtraction atomic.

**Q3: What happens when one item of a multi-item order fails?**
A: `BadRequestException` is a runtime exception, and Spring's default transaction rule rolls back on runtime exceptions. So decrements done for earlier items in the same transaction are undone, no order row is committed, and the cart is not cleared. I did not live-test a two-product rollback; the single-item failure was tested live, and the unit test checks that the order is never saved when the update returns 0.

### What NOT to claim

- Do not say stock can never go negative. The code prevents negative stock through `placeOrder`, but an admin can still set a negative stock through product update if validation is bypassed. Product validation is a later task.
- Do not say cancellation restores stock. Task 4 will add that.
- Do not say deadlocks are impossible. Multi-item orders can still deadlock under concurrency; there is no retry logic yet.
- Do not say it was stress-tested with many parallel requests. It was tested with unit tests and one live sequential run.
- Do not say `SELECT ... FOR UPDATE` or `@Version` is used. It is a conditional `UPDATE` and a transaction.
- Do not say the email send is transactional. It runs inside the method before commit; a later failure would roll back the database changes but the email may already be sent.

### Verification done

- Focused tests: `cd backend && ./mvnw -Dmaven.compiler.proc=full -Dtest=OrderServiceTest,ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest test` -> 23 tests run, 0 failures, 0 errors, BUILD SUCCESS (OrderServiceTest: 3 tests).
- Live check on port 8082 against MySQL with a temporary product (stock 5, price 100) and a temporary user:
  - Add cart qty 2 -> 200. Place order -> 201, `orderId: 9`, status `PENDING`, total 200.0.
  - Product stock after order: 3. Cart after order: `items: []`, `total: 0.0`.
  - Add cart qty 3 while stock was 3 -> 200. Then set stock to 1 in MySQL.
  - Place order -> 400 with `Insufficient stock for product: Task3Check Product`.
  - Stock after failed order: stayed 1. Cart after failed order: still `quantity: 3`, `total: 300.0`.
  - Temporary product and user data were deleted after the check.
- Not live-tested: a multi-item order where the second item fails and the first item's decrement must roll back. That path relies on Spring's runtime-exception rollback and was not run as an integration test.
