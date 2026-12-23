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

---

## Task 4 - Order lifecycle transitions + stock restore on cancel

### Files changed

| File | Change |
|---|---|
| `backend/src/main/java/almora/almorafinal/Repository/ProductRepository.java` | Added `incrementStock(Long id, int quantity)` with `@Modifying` and `@Query("UPDATE Product p SET p.stock = p.stock + :quantity WHERE p.id = :id AND p.stock IS NOT NULL")`. |
| `backend/src/main/java/almora/almorafinal/Services/OrderService.java` | Added `ALLOWED_TRANSITIONS` map and `applyStatusChange(order, newStatus)`. `updateStatusAsAdmin` now validates the transition. Customer `updateStatus` still allows only `CANCELLED`, then uses the same transition check. Cancelling restores stock for every order item through `restoreStock(order)`. Added `@CacheEvict(value = "products", allEntries = true)` on both status update methods so cached product stock is not stale. |
| `backend/src/test/java/almora/almorafinal/OrderServiceTest.java` | Added 4 tests: full lifecycle PENDING -> PAID -> SHIPPED -> DELIVERED, invalid skips/backward/from-terminal transitions, cancel restores stock and a second cancel is rejected, customer can only cancel before shipment and restore stock. |
| `docs/PROJECT_NOTES.md` | This Task 4 section. |

No new endpoint. The existing endpoints now enforce the rules:
- `PUT /api/orders/admin/{id}/status?status=...` (ADMIN only)
- `PUT /api/orders/{id}/status?status=CANCELLED&email=...` (customer cancel only)

### Allowed transitions

| From | To (allowed) |
|---|---|
| `PENDING` | `PAID`, `CANCELLED` |
| `PLACED` (legacy) | `PAID`, `CANCELLED` |
| `PAID` | `SHIPPED`, `CANCELLED` |
| `SHIPPED` | `DELIVERED` |
| `DELIVERED` | none (final) |
| `CANCELLED` | none (final) |

Any other move returns `400 Bad Request` with JSON message `Invalid status transition from OLD to NEW`. A repeated cancel is rejected, so stock is restored only once. Stock restore adds the order item quantity back to each product; products with `stock == null` stay `null`.

### Test steps (curl)

Replace `ADMIN_TOKEN`, `ORDER_ID`, `PRODUCT_ID`, and the customer email. The admin token comes from login after `UPDATE users SET role = 'ADMIN'`.

**1. Skip a state is rejected.**
```bash
curl -i -X PUT "http://localhost:8081/api/orders/admin/ORDER_ID/status?status=SHIPPED" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```
On a `PENDING` order, expected: `400`, `"message":"Invalid status transition from PENDING to SHIPPED"`.

**2. Normal flow PENDING -> PAID -> SHIPPED -> DELIVERED.**
```bash
curl -i -X PUT "http://localhost:8081/api/orders/admin/ORDER_ID/status?status=PAID"    -H "Authorization: Bearer $ADMIN_TOKEN"
curl -i -X PUT "http://localhost:8081/api/orders/admin/ORDER_ID/status?status=SHIPPED" -H "Authorization: Bearer $ADMIN_TOKEN"
curl -i -X PUT "http://localhost:8081/api/orders/admin/ORDER_ID/status?status=DELIVERED" -H "Authorization: Bearer $ADMIN_TOKEN"
```
Expected: each `200`, body `{"message":"Order status updated","status":"..."}`. Stock does not change in these steps.

**3. Cancel restores stock.**
Place an order with qty 2 on a product with stock 5 (stock becomes 3). Then:
```bash
curl -i -X PUT "http://localhost:8081/api/orders/admin/ORDER_ID/status?status=CANCELLED" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
curl -s "http://localhost:8081/api/products/PRODUCT_ID"
```
Expected: `200`, `"status":"CANCELLED"`; product `stock` back to 5.

**4. Cancel twice is rejected and does not restore stock again.**
Run the same cancel call again.
Expected: `400`, `"message":"Invalid status transition from CANCELLED to CANCELLED"`; stock stays 5.

**5. Cancel after shipment or delivery is rejected.**
Move an order to `SHIPPED` or `DELIVERED`, then call cancel.
Expected: `400`, `"message":"Invalid status transition from SHIPPED to CANCELLED"` (or `DELIVERED`); stock unchanged.

**6. Customer cancel.**
```bash
curl -i -X PUT "http://localhost:8081/api/orders/ORDER_ID/status?status=CANCELLED&email=customer@example.com"
```
Expected: `200` for `PENDING`, `PAID`, or `PLACED`; stock restored. A customer request for `SHIPPED` returns `400` `"Customers can only cancel an order, not set it to SHIPPED"`.

### Why this matters

Without transition rules, an admin call could jump from `PENDING` to `DELIVERED`, or cancel a delivered order. Now the service accepts only the real order lifecycle and rejects skips, backward moves, and changes from final states. Cancelling returns reserved stock in the same transaction, so a cancelled order does not lock inventory. Because only a valid cancel can reach `CANCELLED`, stock is restored once.

### 60-second spoken interview answer

"Orders follow a small state machine: PENDING to PAID to SHIPPED to DELIVERED, and CANCELLED before shipment. I put the allowed transitions in one map in the order service, so both the admin update endpoint and the customer cancel endpoint use the same check. Any jump, backward move, or change from a final state throws a `BadRequestException` and returns 400. When an order moves to CANCELLED, I restore stock for each item with an atomic increment query, in the same transaction as the status change. Repeating a cancel is rejected before stock is touched, so stock is restored exactly once. Admin status updates require the ADMIN role from Task 1. I tested the rules with unit tests and a live run against MySQL: a valid order went through PAID, SHIPPED, and DELIVERED, skipping returned 400, cancelling a 2-item order put stock back from 3 to 5, and a second cancel returned 400 without changing stock."

### Follow-up questions

**Q1: Why put the transition rules in the service and not the controller?**
A: Multiple callers can change status: the admin endpoint, the customer cancel endpoint, and later payment confirmation. Putting the rules in one service method means every path follows the same lifecycle. A controller check could be bypassed by a new caller.

**Q2: What happens to stock when an order is cancelled?**
A: Each order item adds its quantity back to the product with `UPDATE Product SET stock = stock + :qty WHERE id = :id AND stock IS NOT NULL`. This runs inside the same transactional method as the status update, so if anything fails, neither the status nor the stock changes. A null stock product stays null, matching the rule that null stock was never decremented.

**Q3: Why not allow cancelling a SHIPPED order?**
A: Once an item has shipped, the business flow is a return or refund, not a simple cancel. Restoring stock automatically at that point would claim the item is back in the warehouse before it actually is. So SHIPPED can only move to DELIVERED, and DELIVERED and CANCELLED are final.

### What NOT to claim

- Do not say payment marks an order PAID yet. In the current code only an admin status update or an order placed with a payment intent ID starts as PAID; payment verification is Task 5.
- Do not say the transition table is stored in the database or configurable. It is a static map in the service.
- Do not say cancel triggers a refund. It only changes status and restores stock.
- Do not say old orders with status `PLACED` follow a different full lifecycle. `PLACED` is treated like `PENDING` and can move to `PAID` or `CANCELLED`.
- Do not say stock restore is idempotent across retries by a separate flag. It is safe because `CANCELLED` is terminal and a repeat cancel is rejected.
- Do not say it uses row locks beyond the atomic increment/decrement statements in the database.

### Verification done

- Focused tests: `cd backend && ./mvnw -Dmaven.compiler.proc=full -Dtest=OrderServiceTest,ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest test` -> 27 tests run, 0 failures, 0 errors, BUILD SUCCESS (OrderServiceTest: 7 tests).
- Live check on port 8082 against MySQL with a temp product (stock 5, price 100) and a temp ADMIN user:
  - Order 1, qty 2: stock 5 -> 3. Admin PENDING -> SHIPPED: 400 `Invalid status transition from PENDING to SHIPPED`. PENDING -> PAID: 200. PAID -> CANCELLED: 200, stock 3 -> 5. Repeat cancel: 400, stock stayed 5. CANCELLED -> PAID: 400.
  - Order 2, qty 1: PENDING -> PAID -> SHIPPED -> DELIVERED all 200. DELIVERED -> CANCELLED: 400, stock stayed 4.
  - Order 3, qty 1: customer SHIPPED request: 400. Customer cancel: 200, stock 3 -> 4.
  - Temporary user, orders, order items, cart, and product were deleted after the check.
- Not live-tested: cancelling a legacy `PLACED` order, and the exact unit-test path where a product has null stock during cancel.

---

## Task 5 - Razorpay TEST mode: create order, verify signature, webhook, simple idempotency

### Files changed

| File | Change |
|---|---|
| `backend/pom.xml` | Added `com.razorpay:razorpay-java:1.4.10`. |
| `backend/src/main/resources/application.properties` | Added `razorpay.key.id=${RAZORPAY_KEY_ID:}`, `razorpay.key.secret=${RAZORPAY_KEY_SECRET:}`, `razorpay.webhook.secret=${RAZORPAY_WEBHOOK_SECRET:}`. |
| `backend/.env.example` | Added placeholder lines for the 3 Razorpay env vars. |
| `backend/src/main/java/almora/almorafinal/Entities/Order.java` | Added `razorpayOrderId` and unique `razorpayPaymentId` columns. |
| `backend/src/main/java/almora/almorafinal/Repository/OrderRepository.java` | Added `findByRazorpayOrderId` and `findByRazorpayPaymentId`. |
| `backend/src/main/java/almora/almorafinal/Services/OrderService.java` | Added `getPayableOrder`, `linkRazorpayOrder`, and `markOrderPaidByRazorpay`. The last method checks the order status and unique payment id for idempotency. |
| `backend/src/main/java/almora/almorafinal/Services/RazorpayService.java` | New. Creates Razorpay orders with the Java SDK, verifies checkout signatures and webhook signatures with `com.razorpay.Utils`, and parses webhook events. |
| `backend/src/main/java/almora/almorafinal/Controller/PaymentController.java` | Added `POST /api/payment/razorpay/create-order`, `POST /api/payment/razorpay/verify-signature`, and `POST /api/payment/razorpay/webhook`. |
| `backend/src/test/java/almora/almorafinal/RazorpayServiceTest.java` | New. 6 unit tests: valid/invalid checkout signature, valid webhook + duplicate, bad webhook signature, ignored event, config/amount validation. |
| `backend/src/test/java/almora/almorafinal/OrderServiceTest.java` | Added 3 tests for Razorpay link/paid idempotency, payment id conflict across orders, and blocked status. |
| `backend/src/test/java/almora/almorafinal/ApiControllersWebMvcTest.java` | Added mocked `RazorpayService` and 3 controller tests. |
| `docs/PROJECT_NOTES.md` | This Task 5 section. |

### Setup before running (Razorpay TEST mode only)

1. Create a Razorpay account and switch the dashboard to **Test Mode**. Generate test API keys (`rzp_test_...`).
2. Add to `backend/.env` (or the environment):
   ```
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx
   RAZORPAY_WEBHOOK_SECRET=xxxxxxxxxxxxxxxx
   ```
   Never commit real keys. `backend/.env` is git-ignored.
3. For webhooks in the dashboard: Settings -> Webhooks -> Add URL `https://<public-url>/api/payment/razorpay/webhook` (use a tunnel such as ngrok or cloudflared for localhost), choose `payment.captured` and `order.paid`, and set a webhook secret that matches `RAZORPAY_WEBHOOK_SECRET`.
4. Restart the backend. `ddl-auto=update` adds `orders.razorpay_order_id` and the unique index on `orders.razorpay_payment_id`.

### Endpoints

All three endpoints are under `/api/payment/razorpay/**`. The webhook has no login token because Razorpay calls it; its only protection is the signature check.

**1. Create order** `POST /api/payment/razorpay/create-order`

Body: `{ "orderId": 42 }` (uses that PENDING order's total) OR `{ "amount": 100, "currency": "INR", "receipt": "test_rcpt_1" }` (standalone test order).

```bash
curl -i -X POST http://localhost:8081/api/payment/razorpay/create-order \
  -H "Content-Type: application/json" \
  -d '{"orderId":42}'
```
Expected: `200`, JSON with `razorpayOrderId` (`order_...`), `keyId` (`rzp_test_...`), `orderId`, `amount`, `amountPaise`, `currency: "INR"`, `receipt`, `status: "created"`. The local order stores the Razorpay order id. Errors: bad amount or currency -> `400`; paid/cancelled local order -> `400`; missing keys -> `400` `Razorpay keys are not configured`.

**2. Verify checkout signature** `POST /api/payment/razorpay/verify-signature`

After Razorpay Checkout succeeds, it returns `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. Send them:
```bash
curl -i -X POST http://localhost:8081/api/payment/razorpay/verify-signature \
  -H "Content-Type: application/json" \
  -d '{"razorpayOrderId":"order_...","razorpayPaymentId":"pay_...","razorpaySignature":"..."}'
```
Expected: `200`, `{"verified":true,"razorpayOrderId":"order_...","razorpayPaymentId":"pay_...","orderId":42,"status":"PAID"}`. The linked order moves from `PENDING` to `PAID`. A bad signature returns `400` `Invalid Razorpay payment signature`. Repeating the same call with the same payment id returns `200` with `PAID` and does not save again.

For a manual local test without Checkout, compute the signature yourself with your key secret:
```bash
SIG=$(printf '%s' 'order_test123|pay_test456' | openssl dgst -sha256 -hmac "$RAZORPAY_KEY_SECRET" -hex | awk '{print $NF}')
```

**3. Webhook** `POST /api/payment/razorpay/webhook`

Raw JSON body + `X-Razorpay-Signature` header. Handles `payment.captured` and `order.paid`. Other events return `200` with `ignored: true`.
```bash
BODY='{"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_test456","order_id":"order_test123","status":"captured","amount":10000}}}}'
WSIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$RAZORPAY_WEBHOOK_SECRET" -hex | awk '{print $NF}')
curl -i -X POST http://localhost:8081/api/payment/razorpay/webhook \
  -H "Content-Type: application/json" \
  -H "X-Razorpay-Signature: $WSIG" \
  -d "$BODY"
```
Expected: `200`, `{"received":true,"event":"payment.captured","razorpayOrderId":"...","razorpayPaymentId":"...","orderId":42,"status":"PAID"}`. Sending the same webhook again also returns `200` with `PAID` (idempotent). Bad signature -> `400` `Invalid Razorpay webhook signature`. Missing signature -> `400`. Use the raw body exactly as received; changing whitespace breaks the signature.

### Simple idempotency

1. `orders.razorpay_payment_id` has a unique index, so one payment id can belong to only one order.
2. `markOrderPaidByRazorpay` looks up the order by Razorpay order id, then:
   - if the order is already `PAID` with the same payment id -> return it, no save (duplicate verify call or duplicate webhook);
   - if the payment id is already on another order -> `409 Conflict`;
   - if the order is not `PENDING` -> `400` (for example `CANCELLED` or `SHIPPED`);
   - otherwise set `razorpayPaymentId` and status `PAID`.
3. `linkRazorpayOrder` and `getPayableOrder` refuse orders that are not `PENDING`.

### Why this matters

The browser never decides that a payment succeeded. The server creates the Razorpay order with secret keys, checks the HMAC signature of what Checkout returns, and also accepts signed webhook events. The order becomes `PAID` only after a valid signature. Idempotency matters because webhooks can arrive twice and a user can click verify twice: the unique payment id plus the order-status check make the second call a safe no-op instead of a duplicate failure or double update.

Note: the existing Stripe checkout and `/api/payment/create-intent` are still in the code. Razorpay is an added test-mode path; the frontend was not switched to Razorpay Checkout in this task.

### 60-second spoken interview answer

"I integrated Razorpay in test mode on the server with the official Java SDK. There are three endpoints. Create-order makes a Razorpay order in paise, using the local PENDING order's total when an order id is given, and saves the Razorpay order id on the order. Verify-signature checks the HMAC-SHA256 signature over `order_id|payment_id` with the key secret and then marks the linked order PAID. Webhook reads the raw body, checks the `X-Razorpay-Signature` header with the webhook secret, and handles `payment.captured` and `order.paid`. For idempotency, I store the payment id in a unique column and the service checks the order status: the same payment id on an already PAID order returns success without saving again, while a payment id already used on another order gives 409. Secrets come from environment variables and are never in code. I tested signature and webhook handling with unit tests and a live run using generated HMAC signatures."

### Follow-up questions

**Q1: Why not trust the amount or status sent by the browser after payment?**
A: The browser can be changed by the user. The signature ties the payment id and order id to the secret key on the server, and the webhook is signed too. The server only accepts a payment after that verification, and the amount comes from the local order, not from the client.

**Q2: How is idempotency handled if both verify-signature and the webhook run?**
A: Both call the same service method. It finds the order by Razorpay order id. If the order is already PAID with the same payment id, it returns the order without saving. The unique index on `razorpay_payment_id` also blocks a payment id from being used on a second order, and a payment id already on another order returns 409. This is a simple idempotency check, not a full event store.

**Q3: Why must the webhook use the raw request body?**
A: The signature is computed over the exact bytes Razorpay sent. If I let Jackson parse and re-serialize the body, or trim or reformat it, the bytes change and the signature check fails. The controller takes the body as a `String` and verifies it before parsing.

### What NOT to claim

- Do not say live payments work. Only TEST mode keys are supported; no real money is processed.
- Do not say the frontend uses Razorpay. The React checkout still uses Stripe; these are backend endpoints tested with curl/Postman.
- Do not claim a successful real Razorpay create-order call was tested. I tested validation and the error path with dummy keys; you must add your real `rzp_test_...` keys to see a live Razorpay order id.
- Do not say refunds are implemented. There is no refund endpoint.
- Do not say webhook events are stored in an event table or that every event is processed. Only `payment.captured` and `order.paid` update an order; other events are acknowledged and ignored.
- Do not say the webhook is protected by login. It is public and protected only by the signature check.
- Do not say the unique index prevents all races perfectly. Two simultaneous requests can both pass the service check; the unique index stops a duplicate payment id, but the error would surface as a server error, not a clean 409.
- Do not say a payment failure event changes the order. `payment.failed` is ignored.

### Verification done

- Focused tests: `cd backend && ./mvnw -Dmaven.compiler.proc=full -Dtest=OrderServiceTest,RazorpayServiceTest,ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest test` -> 39 tests run, 0 failures, 0 errors, BUILD SUCCESS (RazorpayServiceTest: 6, OrderServiceTest: 10).
- Live check on port 8082 with dummy `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET=test_secret`/`RAZORPAY_WEBHOOK_SECRET=whsec_test` against MySQL:
  - Startup created `orders.razorpay_order_id` and the unique index on `orders.razorpay_payment_id`.
  - `create-order` with `{amount: 0}` -> 400 `Payment amount must be greater than zero`; with `currency: "USD"` -> 400 `Only INR is supported`.
  - `create-order` with dummy key id -> reached Razorpay and returned 400 `Razorpay order creation failed: BAD_REQUEST_ERROR:Authentication failed` (expected with dummy keys).
  - Temporary order linked with `razorpay_order_id = order_test123`.
  - `verify-signature` with valid HMAC -> 200, order became `PAID`. Repeat -> 200 `PAID` (no error). Bad signature -> 400.
  - `webhook` `payment.captured` with valid HMAC -> 200 `received: true`, `status: PAID`; repeated -> 200 `PAID`. Bad signature -> 400.
  - Temporary user, order, order item, cart, and product were deleted after the check.
- Not live-tested: a real `create-order` success with your Razorpay test keys, and a real webhook delivery from the Razorpay dashboard.

---

## Task 6 — Input validation, one error format, DTO boundary, login rate limit

### Files changed

| File | Change |
|---|---|
| `backend/src/main/java/almora/almorafinal/DTO/ProductRequest.java` | **New.** Request body for product create/update with Bean Validation (`@NotBlank`, `@NotNull`, `@Positive`, `@Min`). Replaces binding the `Product` entity. |
| `backend/src/main/java/almora/almorafinal/DTO/AddressRequest.java` | **New.** Request body for saving an address. A client can no longer send `id` or `user`. |
| `backend/src/main/java/almora/almorafinal/DTO/ContactRequest.java` | **New.** Request body for the contact form (`@NotBlank`, `@Email`, `@Size(max = 2000)`). A client can no longer set `id`, `status`, or `createdAt`. |
| `backend/src/main/java/almora/almorafinal/DTO/ContactDTO.java` | **New.** Contact response DTO so the `Contact` entity is never returned directly. |
| `backend/src/main/java/almora/almorafinal/common/exception/UnauthorizedException.java` | **New.** 401 for wrong login. |
| `backend/src/main/java/almora/almorafinal/common/exception/RateLimitExceededException.java` | **New.** 429 for too many login attempts. |
| `backend/src/main/java/almora/almorafinal/Config/LoginRateLimiter.java` | **New.** In-memory fixed-window limiter: 5 attempts per (IP + email) key in 60 seconds. Resets on success. |
| `backend/src/main/java/almora/almorafinal/Controller/ProductController.java` | POST/PUT take `@Valid ProductRequest` instead of the `Product` entity. |
| `backend/src/main/java/almora/almorafinal/Services/ProductService.java` | `addProduct` and `upDateProduct` take `ProductRequest` and map it to `Product`. Missing `active` stays `true` on create and keeps the old value on update. |
| `backend/src/main/java/almora/almorafinal/Controller/AddressController.java` | POST takes `@Valid AddressRequest` and builds the `Address`. |
| `backend/src/main/java/almora/almorafinal/Controller/ContactController.java` | POST takes `@Valid ContactRequest` and returns `ContactDTO`. |
| `backend/src/main/java/almora/almorafinal/Controller/AuthController.java` | Login checks the rate limiter, throws `UnauthorizedException` on bad credentials, and throws `BadRequestException` on bad reset/verify input. No hand-built error maps. |
| `backend/src/main/java/almora/almorafinal/common/exception/GlobalExceptionHandler.java` | Added 401 and 429 handlers. All errors now use one shape: `{status, error, message, timestamp, errors?}`. |
| `backend/src/test/java/almora/almorafinal/ApiControllersWebMvcTest.java` | Added tests for product, address, contact validation and DTO binding; login 401 shape; 429 shape. |
| `backend/src/test/java/almora/almorafinal/SecurityRulesTest.java` | Product mock uses `ProductRequest`; added `LoginRateLimiter` mock bean. |
| `backend/src/test/java/almora/almorafinal/LoginRateLimiterTest.java` | **New.** 4 tests: limit, independent keys, reset, new window. |

Already in place before this task, checked and kept:
- BCrypt hashing in `SecurityConfig` (`BCryptPasswordEncoder`) and `UserService` (`encode`/`matches`).
- CORS in `CorsConfig` (origins from `CORS_ALLOWED_ORIGINS`, default `http://localhost:3000,http://localhost:5173`), enabled in `SecurityConfig` with `cors(withDefaults())`.
- One `@RestControllerAdvice` (`GlobalExceptionHandler`); 401/403 from the security filter use the same JSON shape.
- Bean Validation on request records (`LoginRequest`, `RegisterRequest`, `PlaceOrderRequest`, `CreateIntentRequest`, `RazorpayVerifyRequest`, etc.) and `ReviewCreateRequest`, and on query params via `@Min`/`@Validated` in `CartController`.

### How to test (curl / Postman)

Base URL: `http://localhost:8081` (use your running backend port).

1. CORS preflight from the React origin:
```bash
curl -i -X OPTIONS "http://localhost:8081/api/products" \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: authorization,content-type"
```
Expected: `200`, `Access-Control-Allow-Origin: http://localhost:3000`.
With `Origin: http://evil.example`: expected `403 Invalid CORS request`.

2. Validation error shape (contact form):
```bash
curl -i -X POST http://localhost:8081/api/contact \
  -H "Content-Type: application/json" \
  -d '{"name":"","email":"bad","subject":"","message":""}'
```
Expected: `400` with `{"status":400,"error":"Validation failed","message":"Validation failed","timestamp":"...","errors":{"name":"Name is required","email":"Invalid email format","subject":"Subject is required","message":"Message is required"}}`.

3. Register validation:
```bash
curl -i -X POST http://localhost:8081/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"name":"","email":"not-an-email","password":"12"}'
```
Expected: `400`, `errors` has `name`, `email`, `password`.

4. Product create with admin token (DTO binding):
```bash
curl -i -X POST http://localhost:8081/api/products \
  -H "Content-Type: application/json" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{}'
```
Expected: `400`, `errors` has `name`, `category`, `subCategory`, `price`.
```bash
curl -i -X POST http://localhost:8081/api/products \
  -H "Content-Type: application/json" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"name":"Temp Shirt","category":"MEN","subCategory":"Shirt","price":499.0,"stock":2,"id":999,"reviews":[]}'
```
Expected: `201` with a generated `id` (not 999) and no `reviews` field. Delete it after: `DELETE /api/products/{id}` with the admin token -> `200`.
Without a token: `401`.

5. Login 401 and rate limit:
```bash
for i in 1 2 3 4 5 6; do
  curl -s -o /dev/null -w "try$i HTTP %{http_code}\n" -X POST http://localhost:8081/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"ratelimit-test@example.com","password":"wrong123"}'
done
```
Expected: tries 1-5 -> `401` with `{"status":401,"error":"Invalid email or password","message":"Invalid email or password","timestamp":"..."}`. Try 6 -> `429` with `{"status":429,"error":"Too many login attempts. Try again later.","message":"...","timestamp":"..."}`. Wait 60 seconds, or log in with the correct password and email, to reset the counter.

Note: the rate limit key is client IP + email. Other emails from the same IP still work. A successful login clears the counter for that key.

### Why this matters

Bad input should fail at the edge with a clear 400, not reach the database or blow up as a 500. DTOs stop clients from setting entity fields like `id`, `user`, or `role`. The rate limit makes password guessing slow with a few lines of code and no extra service.

### 60-second spoken interview answer

"I hardened the API boundary. Request bodies for products, addresses, and the contact form now use DTOs with Jakarta Bean Validation, so the client cannot bind JPA entities or set fields like `id` or `user`, and bad input returns 400 with a map of field errors. All errors, including 401 and 403 from Spring Security and 429, use one JSON shape with status, error, message, and timestamp. Passwords are hashed with BCrypt. CORS allows only the configured frontend origins. Login has a small in-memory rate limit: five attempts per IP and email per minute, then 429. I know it is per server instance and resets on restart; I picked it because it needs no Redis and is easy to explain. I tested the rules with MockMvc and live curls, including the CORS preflight and the 401 to 429 switch on the sixth login."

### Follow-up questions

**Q1: Why is the rate limiter in memory, and what breaks with two servers?**
A: Each server has its own counter, so with two instances a client gets five attempts per instance. A restart also clears the counters. That is fine for a single-instance demo. For production with several instances I would move the counter to Redis with an expiry.

**Q2: Why key the limit on IP plus email instead of just IP?**
A: IP alone can block a whole office or campus that shares one public IP. Email alone lets an attacker lock out a known account from anywhere. Together, one attacker can slow guesses against one account from one IP, while other users on the same IP still can log in
. A real system could also add a CAPTCHA.

**Q3: Why use DTOs instead of validating the entity directly?**
A: Binding an entity ties the HTTP contract to the database model. A client could try to set `id`, `reviews`, or the address `user`. DTOs make the accepted fields explicit, let validation messages belong to the API, and prevent accidental data leaks like returning password fields. The cost is a small mapping in the service.

### What NOT to claim

- Do not say the rate limit works across multiple servers or survives a restart. It is in memory, per JVM.
- Do not say all endpoints are protected or rate limited. Only login is rate limited; other endpoints keep their earlier access rules.
- Do not say the rate limit stops distributed attacks. It is a basic in-memory throttle.
- Do not say CORS is a security control on its own. It is a browser rule; the real checks are the JWT rules and validation on the server.
- Do not say every endpoint was converted to DTOs from scratch. Most already used DTOs or request records; this task added DTOs for product writes, address input, and contact input/output.
- Do not say a real admin account was used for the live product check. A temporary user was promoted with SQL and deleted after the check.

### Verification done

- Focused tests: `cd backend && ./mvnw -Dmaven.compiler.proc=full -Dtest=OrderServiceTest,RazorpayServiceTest,ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest,LoginRateLimiterTest test` -> 48 tests run, 0 failures, 0 errors, BUILD SUCCESS.
- Live check on port 8082 against MySQL:
  - CORS preflight from `http://localhost:3000` -> 200 with allow-origin, methods, headers; from `http://evil.example` -> 403 `Invalid CORS request`.
  - `POST /api/contact` with bad body -> 400 with `errors` for name, email, subject, message.
  - `POST /api/users/register` with bad body -> 400 with `errors` for name, email, password.
  - `POST /api/orders/place` with bad email -> 400 with `errors.email`.
  - Login with wrong password, same email: tries 1-5 -> 401 with the standard error body; try 6 -> 429.
  - Temporary user registered, promoted to ADMIN with SQL, logged in. `POST /api/products` with `{}` -> 400 with field errors. Valid product with extra `id: 999` and `reviews: []` -> 201 with generated id 508 and no `reviews` field. Product deleted -> 200. Temporary user and token rows deleted.
- Not live-tested: CORS from a real browser on the React app; a real frontend page that calls `/api/contact` or `/api/addresses` (none found in `frontend/src`).

---

## Final step - README rewrite, resume bullets, deployment checklist

### Files changed

| File | Change |
|---|---|
| `README.md` | Rewritten from scratch: overview, stack, features, architecture and flow, full API list, env var tables, run steps, screenshot and live-link placeholders, free-tier deployment checklist (Render/Railway, Aiven/Railway MySQL, Vercel/Netlify), 3 resume bullets, known limits. Removed old claims that did not match the code (RabbitMQ, MinIO, Kubernetes, "production-grade", Docker). |
| `docs/PROJECT_NOTES.md` | This section. |

### Accuracy choices

- API list is taken from the controllers, not from the old README. Only methods and paths that exist are listed.
- Auth column says "Public" for endpoints that have no token check at the HTTP layer. The README says plainly that those endpoints use `email` in a query or body, not the token.
- Razorpay is described as backend-only TEST mode. Stripe stays the frontend checkout.
- Redis is described as optional cache, not as a required service.
- Test count is 48 from the focused suite command; the README does not claim the full suite was run.
- Screenshots and live links are explicit placeholders. The app is not deployed yet.
- Deployment checklist notes that the app reads `SERVER_PORT`, not `PORT`, and adds an SPA rewrite step for React Router.
- README build note: on JDK 23+ add `-Dmaven.compiler.proc=full` for Lombok; the same flag is shown for the test command.

### Verification done

- Read the controllers, `application.properties`, `.env.example`, `pom.xml`, `package.json`, `App.jsx`, and Tasks 1-6 notes before writing.
- `git status` checked: Tasks 4-6 and README changes are still local and not committed.
- No code change and no test run for this step; it is a docs-only change.

### What NOT to claim

- Do not say the app is deployed. The live links are placeholders.
- Do not say screenshots exist. They are placeholders.
- Do not say the full test suite passes. Only the 48-test focused suite was run.
- Do not say the resume bullets include measured speedups or production traffic. They do not.

---

## Task 7 - Admin-only product image upload to S3-compatible storage (MinIO / Cloudflare R2)

### Files changed

| File | Change |
|---|---|
| `backend/pom.xml` | Added `io.minio:minio:8.6.0` and pinned `com.squareup.okhttp3:okhttp:4.12.0` (MinIO 8.6.0 needs OkHttp >= 4.11.0). |
| `backend/src/main/resources/application.properties` | Added multipart limits (`max-file-size=5MB`, `max-request-size=6MB`) and `app.storage.s3.*` properties (endpoint, access-key, secret-key, bucket, public-url, region). `server.port=${SERVER_PORT:${PORT:8081}}` so a host-assigned `PORT` works. `management.health.redis.enabled=${REDIS_HEALTH_ENABLED:false}`. |
| `backend/src/main/java/almora/almorafinal/common/exception/StorageException.java` | **New.** RuntimeException for storage failures, mapped to HTTP 502. |
| `backend/src/main/java/almora/almorafinal/Services/ImageStorageService.java` | **New.** Configured check, content-type allow list (JPEG/PNG/WebP), magic-byte check, size check (5 MB), bucket auto-create with public-read policy only when missing, upload, and URL building. |
| `backend/src/main/java/almora/almorafinal/Controller/ProductController.java` | Added `POST /api/products/images` (ADMIN only via security rules) accepting multipart `file` and returning `{"url": ...}` with `201 Created`. |
| `backend/src/main/java/almora/almorafinal/common/exception/GlobalExceptionHandler.java` | Added handlers: `StorageException` -> 502, `MaxUploadSizeExceededException` -> 413, `MissingServletRequestPartException` / `MultipartException` -> 400. |
| `backend/src/test/java/almora/almorafinal/ImageStorageServiceTest.java` | **New.** 7 unit tests: unconfigured, empty, bad content type, spoofed content, too large, storage failure, success URL. |
| `backend/src/test/java/almora/almorafinal/ApiControllersWebMvcTest.java` | Added `@MockitoBean ImageStorageService` and controller tests for the upload endpoint. |
| `backend/src/test/java/almora/almorafinal/SecurityRulesTest.java` | Added `@MockitoBean ImageStorageService`. |
| `backend/.env.example` | Added `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_PUBLIC_URL`, `S3_REGION`. |
| `backend/Dockerfile`, `backend/.dockerignore` | **New.** Multi-stage Docker build (Maven build, JRE 17 runtime) for Render/Railway. |
| `frontend/vercel.json`, `frontend/public/_redirects` | **New.** SPA rewrite for Vercel and Netlify. |
| `render.yaml` | **New.** Render Blueprint for the backend web service. |

### Setup before running (S3-compatible storage)

Storage is optional. If `S3_ENDPOINT`, `S3_ACCESS_KEY`, or `S3_SECRET_KEY` is blank, `POST /api/products/images` returns `400 "Object storage is not configured"`.

**Local MinIO (for testing):**
```bash
docker run -d --name minio -p 9000:9000 -p 9001:9001 \
  -e MINIO_ROOT_USER=minioadmin -e MINIO_ROOT_PASSWORD=minioadmin123 \
  minio/minio server /data --console-address ":9001"
```
Add to `backend/.env`:
```
S3_ENDPOINT=http://127.0.0.1:9000
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin123
S3_BUCKET=almora-products
S3_PUBLIC_URL=http://127.0.0.1:9000/almora-products
S3_REGION=us-east-1
```
The bucket is created on first upload and gets a public-read policy, so uploaded image URLs open without authentication.

**Cloudflare R2 (for production):**
- Create an R2 bucket and an API token with Object Read & Write.
- `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`
- `S3_ACCESS_KEY` / `S3_SECRET_KEY` = the R2 access key id / secret access key.
- `S3_BUCKET` = bucket name.
- `S3_PUBLIC_URL` = the bucket's public URL (R2 public bucket domain or a custom domain). If empty, the URL falls back to `endpoint/bucket/key`, which only works if the endpoint serves objects directly.

### Endpoint

`POST /api/products/images` (ADMIN only). Multipart form field `file`. Returns `201` with `{"url": "..."}`.

Validation:
- Content type must be `image/jpeg`, `image/png`, or `image/webp` (also accepts `image/jpg`).
- Magic bytes must match the declared type (spoofed content -> `400`).
- Size must be 5 MB or less (`413` when the multipart layer rejects an oversized file, `400` when the service check triggers).
- Missing file part -> `400`.
- Storage failure (bucket or upload error) -> `502`.
- Unconfigured storage -> `400 "Object storage is not configured"`.

### Test steps (curl)

Use an admin token (`ADMIN_TOKEN`) from login after `UPDATE users SET role = 'ADMIN'`.

**1. Valid PNG upload.**
```bash
curl -i -X POST http://localhost:8081/api/products/images \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -F "file=@test.png;type=image/png"
```
Expected: `201 Created`, body `{"url":"http://127.0.0.1:9000/almora-products/products/<uuid>.png"}`. `GET <url>` returns `200` with the image.

**2. No token.**
```bash
curl -i -X POST http://localhost:8081/api/products/images \
  -F "file=@test.png;type=image/png"
```
Expected: `401`.

**3. USER token.**
```bash
curl -i -X POST http://localhost:8081/api/products/images \
  -H "Authorization: Bearer $USER_TOKEN" \
  -F "file=@test.png;type=image/png"
```
Expected: `403`.

**4. Bad content type.**
```bash
curl -i -X POST http://localhost:8081/api/products/images \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -F "file=@note.txt;type=text/plain"
```
Expected: `400` `Only JPEG, PNG, and WebP images are allowed`.

**5. Spoofed content (image content type, non-image bytes).**
```bash
curl -i -X POST http://localhost:8081/api/products/images \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -F "file=@note.txt;type=image/png"
```
Expected: `400` `File content does not match its declared type`.

**6. Oversized file (> 5 MB).**
```bash
curl -i -X POST http://localhost:8081/api/products/images \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -F "file=@big.bin;type=image/png"
```
Expected: `413` `File size must be 5MB or less`.

**7. Missing file part.**
```bash
curl -i -X POST http://localhost:8081/api/products/images \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```
Expected: `400`.

**8. Health check.**
```bash
curl -s http://localhost:8081/actuator/health
```
Expected: `{"status":"UP"}`.

### Why this matters

Product images should not be stored in the database or in the backend jar. Uploading to S3-compatible storage keeps the backend stateless and lets a CDN or the bucket serve images directly. The bucket is auto-created on first upload so a fresh deploy works without manual setup, and the public-read policy means the returned URL is usable as-is. Validation by content type and magic bytes prevents uploading scripts or spoofed files, and the size limit protects the server and storage.

### 60-second spoken interview answer

"I added an admin-only image upload endpoint that stores files in S3-compatible object storage. I used the MinIO Java client because it works with both a local MinIO instance and Cloudflare R2, so the same code runs in dev and prod. The endpoint accepts a multipart file, checks the content type against JPEG, PNG, and WebP, verifies the magic bytes so a renamed file is rejected, and enforces a 5 MB limit. It creates the bucket on first upload and sets a public-read policy, then returns a URL. Errors map to 400 for bad input, 403 for non-admins, 413 for oversized files, and 502 for storage failures. Secrets come from environment variables, and when storage is not configured the endpoint returns 400 instead of crashing. I tested all paths live against a local MinIO container and covered the service logic with seven unit tests."

### Follow-up questions

**Q1: Why MinIO client instead of the AWS SDK?**
A: The MinIO client speaks the S3 protocol and is much smaller. It works with MinIO, Cloudflare R2, and AWS S3, so one code path covers local dev and production. The AWS SDK would add more dependencies for the same result.

**Q2: Why check magic bytes when the content type is already checked?**
A: The content type is sent by the client and can be spoofed. A file named `evil.png` with `text/plain` content is caught by the content-type check, but a file with `image/png` content type and HTML bytes would pass that check. Magic bytes confirm the file actually starts with the PNG signature.

**Q3: Why auto-create the bucket instead of requiring setup?**
A: It makes a fresh deploy work without manual steps, which matters for free-tier hosting and for reviewers. The policy is only set when the bucket is missing, so an existing bucket with custom settings is not overwritten.

### What NOT to claim

- Do not say images are served through the backend. They are served directly from the bucket URL.
- Do not say the bucket policy is updated on every upload. It is set only when the bucket is created.
- Do not say upload works without configuration. When storage env vars are missing, the endpoint returns 400.
- Do not say a real Cloudflare R2 upload was tested. Only local MinIO was tested live; R2 uses the same S3 protocol but was not exercised.
- Do not say there is image resizing or thumbnail generation. Files are stored as-is.
- Do not say there is virus scanning or content moderation. There is not.
- Do not say the 5 MB check always returns 413. Files slightly over 5 MB that pass the multipart layer return 400 from the service check.

### Verification done

- Focused tests: `cd backend && ./mvnw -Dmaven.compiler.proc=full -Dtest=OrderServiceTest,RazorpayServiceTest,ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest,LoginRateLimiterTest,ImageStorageServiceTest test` -> 55 tests run, 0 failures, 0 errors, BUILD SUCCESS.
- Live check against local MinIO (port 9010) on backend port 8082:
  - `GET /actuator/health` -> 200 `{"status":"UP"}`.
  - Valid 1x1 PNG with admin token -> 201 with URL; `GET <url>` -> 200.
  - No token -> 401; USER token -> 403.
  - Bad content type -> 400; spoofed content -> 400; oversized (6 MB) -> 413; missing file part -> 400.
- Temp MinIO container, backend process, temp users, and test files were removed after the check. `backend/.env` was restored from its backup and the backup deleted.


---

## Deploy-readiness - Dockerfile, Render, Vercel, SPA redirects

### Files changed

| File | Change |
|---|---|
| `backend/Dockerfile` | Multi-stage build: Maven builds the jar, then a JRE 17 image runs it. Exposes 8080 and uses `SERVER_PORT`/`PORT`. |
| `backend/.dockerignore` | Excludes `target`, `.env`, `.git`, IDE files. |
| `frontend/vercel.json` | SPA rewrite: all paths to `/index.html`. |
| `frontend/public/_redirects` | Netlify SPA rewrite: `/* /index.html 200`. |
| `render.yaml` | Render Blueprint for the backend web service (Docker, health check `/actuator/health`). |

### How to use

- **Render (backend):** New Web Service -> Docker, root directory `backend`. Render builds from `backend/Dockerfile`. Set env vars in the dashboard (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, and optional `S3_*`, `RAZORPAY_*`, `MAIL_*`). Health check path `/actuator/health`.
- **Vercel (frontend):** Import repo, root directory `frontend`, build `npm run build`, output `dist`. `frontend/vercel.json` handles SPA routing. Set `VITE_API_URL` and `VITE_STRIPE_PUBLISHABLE_KEY`.
- **Netlify (frontend):** Same build; `frontend/public/_redirects` handles SPA routing.
- **Database:** Aiven or Railway MySQL free tier. Build `DB_URL` with `sslMode=REQUIRED` if the provider requires TLS.
- **Images:** Cloudflare R2 or any S3-compatible bucket; set the `S3_*` env vars.

### Why this matters

Free-tier hosting needs a container or a build command plus a start command. The Dockerfile makes the backend deployable to Render, Railway, or any container host without installing JDK or Maven on the host. The SPA rewrites fix React Router 404s on refresh. `server.port=${SERVER_PORT:${PORT:8081}}` lets the app read a host-assigned `PORT` without code changes.

### What NOT to claim

- Do not say the app is deployed or that live links exist. The files are ready; deployment is a manual step.
- Do not say CI or automated tests run on push. There is no pipeline.
- Do not say the Docker image was pushed to a registry. It was only built locally for verification.


---

## Task 8: Replace mock product data with a real dataset (Myntra fashion catalog)

### What changed
- Added `backend/src/main/resources/data/products.json`: 500 curated products derived from the Myntra fashion products catalog (names, brands, categories, colors, prices in INR, descriptions).
- Rewrote `backend/src/main/java/almora/almorafinal/Config/ProductSeeder.java` to load products from that JSON instead of generating 500 fake "MEN Shirt 1"-style rows. It now runs on the default profile (was `dev`-only, so it never ran in normal mode).
- On startup it removes unreferenced legacy mock products (example.com images), fixes image URLs for any mock product still referenced by orders, then seeds real products up to 500 total.
- Added `findReferencedProductIds()` to `ProductRepository` so the seeder never deletes a product an order depends on.
- Product images use deterministic picsum.photos URLs seeded by product id (the Myntra CSV has no image URLs); real photos can be uploaded later through the admin image upload endpoint.

### Files changed
- `backend/src/main/resources/data/products.json` (new)
- `backend/src/main/java/almora/almorafinal/Config/ProductSeeder.java`
- `backend/src/main/java/almora/almorafinal/Repository/ProductRepository.java`

### Verify
- Start backend (`./mvnw spring-boot:run` with JDK 24 flag). Watch logs for "Removed ... unreferenced mock products" and "... real products seeded".
- `GET http://localhost:8081/api/products?page=0&size=5` returns real product names, brands, and INR prices; imageUrls point to picsum (HTTP 200).
- DB: `SELECT COUNT(*) FROM products;` = 500; `SELECT name, category, brand, price FROM products LIMIT 5;` shows Myntra products.

### Why this matters
Mock data with broken example.com images and generic names made the demo look unfinished. Real, categorized, priced products with working images make the storefront usable and the filters/search meaningful. Running the seeder on the default profile means a fresh database is populated automatically.

### 60-second interview answer
"The app used to generate 500 fake products with example.com images, and the seeder only ran under a dev profile that nobody activated. I replaced it with a loader that reads a curated JSON built from the Myntra fashion catalog, runs on the default profile, and is idempotent: it removes unreferenced legacy mock products, repairs image URLs for mock products still referenced by orders, then tops up to 500 real products. I added a repository query so the seeder never deletes a product an order depends on, keeping order history intact."

### Follow-up questions
- **Q: Why not download the dataset at runtime?** A: Network at startup is fragile and slow; bundling a curated JSON makes the app deterministic and offline-capable.
- **Q: The Myntra CSV has no image URLs.** A: I use deterministic picsum URLs seeded by product id so images always load; real photos can be uploaded via the admin S3 image endpoint.
- **Q: Does this break existing orders?** A: No. Products referenced by order_items are never deleted; only their broken image URLs are repaired.

### What NOT to claim
- Do not say the images are real product photos; they are deterministic placeholder images.
- Do not say all 12,491 Myntra rows are loaded; only a curated 500-row subset (250 men / 250 women).
- Do not say the seeder is safe to run repeatedly on a production database with live orders; it deletes unreferenced products.

---

## Task 9: Admin dashboard analytics, reports, and review replies

### Files changed
- Backend: `pom.xml` (Apache POI 5.3.0, OpenPDF 1.3.32), `Entities/Review.java` (adminReply, repliedAt), `DTO/ReviewDTO.java`, `DTO/AdminStatsDTO.java` (new), `Services/ReviewService.java`, `Services/AdminAnalyticsService.java` (new), `Services/ReportService.java` (new), `Controller/ReviewController.java`, `Controller/AdminController.java` (new), `Config/SecurityConfig.java`.
- Frontend: `package.json` (recharts), `src/api/adminService.js` (new), `src/pages/AdminDashboard.jsx`, `src/pages/AdminReviews.jsx` (new), `src/pages/AdminLayout.jsx`, `src/App.jsx`.

### Summary
- Added `/api/admin/stats` returning product/order/revenue/quantity KPIs, orders-by-status, revenue-by-month, top products, category stats, low-stock alerts, and review rating distribution.
- Dashboard now renders Recharts line/bar/pie/funnel charts plus KPI cards and low-stock list. Report download buttons generate Excel (multi-sheet) or PDF on the backend and stream to the browser.
- Added `/api/admin/reports/sales?format=xlsx|pdf` for one-click report download (no cloud storage, per choice).
- Added review reply capability: `/api/reviews/admin/all` and `PUT /api/reviews/admin/{id}/reply`; admin page lists reviews with reply input.
- Security rules protect `/api/admin/**` and `/api/reviews/admin/**` with ADMIN role.

### Verify
- Login as admin, GET `/api/admin/stats` returns JSON with all fields.
- GET `/api/admin/reports/sales?format=xlsx` returns a valid .xlsx; `?format=pdf` returns a valid PDF.
- Admin dashboard renders charts; Excel/PDF download works; reviews page reply persists.

### Why this matters
Admins can now visualize sales, earnings, and product performance instead of raw tables, export reports on demand, and respond to customer reviews.

### 60-second interview answer
"I extended the admin dashboard with a backend analytics endpoint that aggregates orders, revenue, top products, categories, low stock, and review ratings, and a frontend that renders them with Recharts. I added on-demand Excel (Apache POI, multi-sheet) and PDF (OpenPDF) report generation streamed to the browser, plus an admin reply field on reviews. All new endpoints are protected by the ADMIN role in Spring Security."

### Follow-up questions
- **Q: Why not store reports in cloud storage?** A: The user chose direct download only; storing would add a Report entity and MinIO lifecycle management.
- **Q: How is revenue computed?** A: Sum of totalAmount (falling back to totalPrice for legacy rows) on PAID/SHIPPED/DELIVERED orders; no cost-of-goods field exists, so this is gross revenue.
- **Q: Funnel data?** A: Derived from order lifecycle statuses, not cart-event tracking.

### What NOT to claim
- Do not say net profit is computed; only gross revenue is available.
- Do not say reports are stored or deletable; they are generated on demand and downloaded.
- Do not say funnel tracks checkout conversion events; it approximates from order statuses.
