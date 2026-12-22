# Phase 1 — Repository audit

## Scope and counting rules

This audit counts Java controller methods annotated with an HTTP method mapping as REST endpoints. A controller-level `@RequestMapping` is a path prefix, not an additional endpoint. Entity counts are Java classes annotated with `@Entity`. The React-page count is the number of page components under `frontend/src/pages`; `/orders` and `/orders/:id` are two routes that reuse the same page component.

## Resume-claim verification

| Resume claim | Status | Evidence and what the code actually shows |
|---|---|---|
| 29 REST endpoints | **VERIFIED** | 29 method-level mappings across the nine controllers listed below. Endpoint mapping and method references are in the endpoint inventory. |
| 10 JPA entities | **VERIFIED** | Ten `@Entity` classes are listed below: `Address`, `Cart`, `CartItem`, `Contact`, `Order`, `OrderItem`, `Product`, `Review`, `User`, and `VerificationToken`. |
| 13 React pages | **VERIFIED** | Thirteen page components are imported and routed in `frontend/src/App.jsx:13-25,47-88`; the individual page files are under `frontend/src/pages/`. There are 14 route declarations because two URLs render the same `Orders` component. |
| Product filtering with JPA Specifications: 7 optional filters including keyword search | **VERIFIED** | `ProductFilterRequest` has seven fields (`category`, `subCategory`, `brand`, `color`, `minPrice`, `maxPrice`, `keyword`); `ProductSpecification.filterProducts` conditionally adds predicates for each (`DTO/ProductFilterRequest.java:12-20`, `specification/ProductSpecification.java:13-115`). |
| Pagination and sorting | **VERIFIED** | `ProductController.getAllProducts` accepts Spring `Pageable`, and `ProductService.getAllProducts` calls `repo.findAll(spec, pageable)` and returns paging metadata (`Controller/ProductController.java:34-42`, `Services/ProductService.java:99-128`). `Pageable` supports requested sorting as well as page and size. |
| N+1 queries reduced using `@BatchSize(20)` and a grouped rating query | **PARTIAL** | `Product.sizes` and `Product.imageUrls` have `@BatchSize(size = 20)` (`Entities/Product.java:40-41,54-55`). Product listing calls one grouped review-summary query for the page (`Services/ProductService.java:103-118`; `Repository/ReviewRepository.java:23-34`). This is not a blanket N+1 fix or a measured performance result: the single-product conversion calls the per-product average and count methods (`Services/ProductService.java:33-35,134-138`; `Services/ReviewService.java:85-97`). |
| Redis caching for product listings: 5-minute TTL, eviction on create, update and delete | **VERIFIED** | Caching is enabled in `AlmoraFinalApplication` (`:5-9`); `RedisConfig.redisCacheConfiguration` sets a five-minute TTL and `cacheManger` builds a Redis cache manager (`Config/RedisConfig.java:16-37`). `ProductService.getAllProducts` is `@Cacheable`, while `addProduct`, `upDateProduct`, and `delete` evict all `products` entries (`Services/ProductService.java:86-99,142-167`). This does not evict when a review changes. |
| `PageResponse` DTO | **VERIFIED** | `DTO/PageResponse.java:9-20` defines content, page, size, total counts, and first/last flags; `ProductService.getAllProducts` constructs it (`Services/ProductService.java:120-128`). |
| Global exception handler | **VERIFIED** | `common/exception/GlobalExceptionHandler.java:11-48` maps general exceptions, not-found exceptions, and validation exceptions to JSON response bodies. The general handler returns HTTP 500 for any `Exception`. |
| JWT authentication and role-based access (Spring Security) | **NOT FOUND** | `AuthController.login` explicitly says JWT will be added later and returns user information, not a token (`Controller/AuthController.java:33-56`). `Config/SecurityConfig.java:8-13` only defines a BCrypt `PasswordEncoder`; `backend/pom.xml:73` includes `spring-security-crypto`, not the Spring Security web starter. No JWT filter, `SecurityFilterChain`, role field, or backend role-check annotation was found. `frontend/src/components/ProtectedRoute.jsx` is only a client-side route guard and does not authorize API calls. |
| Stripe payments | **PARTIAL** | `StripeService.createPaymentIntent` creates a Stripe PaymentIntent and returns its client secret/id; `verifyPayment` retrieves it (`Services/StripeService.java:28-53`). `PaymentController` exposes create and retrieve-status endpoints (`Controller/PaymentController.java:21-45`). However, `OrderController.placeOrder` marks an order `PAID` merely when a payment-intent ID is present, without checking Stripe (`Controller/OrderController.java:33-55`). |
| Cart, orders, reviews | **PARTIAL overall** | Cart endpoints exist (`Controller/CartController.java:31-64`); review add/list/summary endpoints exist (`Controller/ReviewController.java:24-44`). Order endpoints and entities exist, but `OrderController.placeOrder` creates an `Order` from email, amount, and optional payment-intent ID; it does not populate order items from the cart (`Controller/OrderController.java:33-55`). Treat “cart and reviews exist; order placement is skeletal” as the accurate statement. |

### Summary of the claims

- **Accurately countable:** 29 endpoints, 10 JPA entities, 13 page components, and 7 optional product filters.
- **Implemented with limitations:** pagination/sorting, Redis product-list caching, PageResponse, exception mapping, and grouped review aggregation.
- **Do not claim:** JWT authentication or role-based API access.
- **Qualify:** Stripe payment and order placement are not joined by a verified server-side payment-to-order workflow.

## REST endpoint inventory — exact count: 29

“Auth required” below means enforced by the backend API, not merely hidden behind a React route. No controller method has a backend authentication or role annotation, and the repository has no JWT filter or Spring Security web filter-chain configuration. Therefore the code does not establish an authenticated principal for these endpoints. Roles are not defined/enforced in the API.

| # | HTTP | Full path | Controller method | Auth required? | Role | Mapping evidence |
|---:|---|---|---|---|---|---|
| 1 | POST | `/api/contact` | `ContactController.receiveContact` | No | None | `Controller/ContactController.java:10,16-18` |
| 2 | POST | `/api/users/register` | `UserController.register` | No | None | `Controller/UserController.java:15,28-31` |
| 3 | GET | `/api/users/byEmail` | `UserController.getByEmail` | No | None | `Controller/UserController.java:15,45-47` |
| 4 | PUT | `/api/users/{id}` | `UserController.updateUserProfile` | No | None | `Controller/UserController.java:15,57-60` |
| 5 | POST | `/api/auth/login` | `AuthController.login` | No | None | `Controller/AuthController.java:15,33-35` |
| 6 | POST | `/api/auth/resetPassword` | `AuthController.resetPassword` | No | None | `Controller/AuthController.java:15,60-62` |
| 7 | GET | `/api/auth/verify-email` | `AuthController.verifyEmail` | No | None | `Controller/AuthController.java:15,75-77` |
| 8 | GET | `/api/cart` | `CartController.viewCart` | No | None | `Controller/CartController.java:14,31-34` |
| 9 | POST | `/api/cart/add` | `CartController.addItem` | No | None | `Controller/CartController.java:14,37-42` |
| 10 | PUT | `/api/cart/update` | `CartController.updateItem` | No | None | `Controller/CartController.java:14,45-51` |
| 11 | DELETE | `/api/cart/remove` | `CartController.removeItem` | No | None | `Controller/CartController.java:14,54-58` |
| 12 | DELETE | `/api/cart/clear` | `CartController.clearCart` | No | None | `Controller/CartController.java:14,61-65` |
| 13 | POST | `/api/reviews/addReview` | `ReviewController.addReview` | No | None | `Controller/ReviewController.java:17,24-29` |
| 14 | GET | `/api/reviews/product/{productId}` | `ReviewController.getForProduct` | No | None | `Controller/ReviewController.java:17,33-36` |
| 15 | GET | `/api/reviews/product/{productId}/summary` | `ReviewController.getSummary` | No | None | `Controller/ReviewController.java:17,40-44` |
| 16 | POST | `/api/addresses/user/{userId}` | `AddressController.addAddress` | No | None | `Controller/AddressController.java:13,24-28` |
| 17 | GET | `/api/addresses/user/{userId}` | `AddressController.getAddresses` | No | None | `Controller/AddressController.java:13,38-40` |
| 18 | DELETE | `/api/addresses/{addressId}` | `AddressController.deleteAddress` | No | None | `Controller/AddressController.java:13,44-47` |
| 19 | POST | `/api/products` | `ProductController.addProduct` | No | None | `Controller/ProductController.java:20,27-30` |
| 20 | GET | `/api/products` | `ProductController.getAllProducts` | No | None | `Controller/ProductController.java:20,34-42` |
| 21 | GET | `/api/products/{id}` | `ProductController.getById` | No | None | `Controller/ProductController.java:20,45-48` |
| 22 | PUT | `/api/products/{id}` | `ProductController.updateProduct` | No | None | `Controller/ProductController.java:20,52-55` |
| 23 | DELETE | `/api/products/{id}` | `ProductController.delete` | No | None | `Controller/ProductController.java:20,58-62` |
| 24 | POST | `/api/orders/place` | `OrderController.placeOrder` | No | None | `Controller/OrderController.java:16,33-34` |
| 25 | GET | `/api/orders/history` | `OrderController.getHistory` | No | None | `Controller/OrderController.java:16,71-74` |
| 26 | GET | `/api/orders/get/{id}` | `OrderController.getOrder` | No | None | `Controller/OrderController.java:16,77-80` |
| 27 | PUT | `/api/orders/{id}/status` | `OrderController.updateStatus` | No | None | `Controller/OrderController.java:16,83-86` |
| 28 | POST | `/api/payment/create-intent` | `PaymentController.createPaymentIntent` | No | None | `Controller/PaymentController.java:16,21-29` |
| 29 | GET | `/api/payment/verify/{paymentIntentId}` | `PaymentController.verifyPayment` | No | None | `Controller/PaymentController.java:16,33-44` |

**Count check:** Contact 1 + Users 3 + Auth 3 + Cart 5 + Reviews 3 + Addresses 3 + Products 5 + Orders 4 + Payment 2 = **29**.

## JPA entity inventory — exact count: 10

| # | Entity class | Evidence |
|---:|---|---|
| 1 | `Address` | `Entities/Address.java:9,14` |
| 2 | `Cart` | `Entities/Cart.java:11,19` |
| 3 | `CartItem` | `Entities/CartItem.java:7,15` |
| 4 | `Contact` | `Entities/Contact.java:11,16` |
| 5 | `Order` | `Entities/Order.java:10,17` |
| 6 | `OrderItem` | `Entities/OrderItem.java:6,13` |
| 7 | `Product` | `Entities/Product.java:14,21` |
| 8 | `Review` | `Entities/Review.java:9,16` |
| 9 | `User` | `Entities/User.java:13,21` |
| 10 | `VerificationToken` | `Entities/VerificationToken.java:11,15` |

## README mismatches against code

| README statement | What the repository currently shows | Evidence |
|---|---|---|
| JWT authentication and protected APIs are presented as implemented. | Login checks a BCrypt password and returns user info; the controller comment says JWT is still future work. There is no backend API authentication/authorization implementation. | `README.md:10,106,131,403-416`; `backend/src/main/java/almora/almorafinal/Controller/AuthController.java:33-56`; `backend/src/main/java/almora/almorafinal/Config/SecurityConfig.java:8-13`; `backend/pom.xml:73` |
| Role-based authorization and admin management are listed as features. | No role field or role enforcement was found; product create/update/delete and order-status update methods have no backend role checks. | `README.md:121-135`; `backend/src/main/java/almora/almorafinal/Entities/User.java:21-49`; endpoint inventory above |
| The database section lists only six “current entities.” | There are ten `@Entity` classes, including address, cart item, order item, and verification token. | `README.md:435-450`; entity inventory above |
| Redis is listed as future technology, future scope, and “⏳”; the backend README says Redis “may be introduced later.” | Redis cache configuration, cache activation, product-list caching, 5-minute TTL, and product CRUD eviction are present in code. | `README.md:184,632,704,731`; `backend/README.md:996-1011`; `backend/src/main/java/almora/almorafinal/AlmoraFinalApplication.java:5-9`; `backend/src/main/java/almora/almorafinal/Config/RedisConfig.java:16-37`; `backend/src/main/java/almora/almorafinal/Services/ProductService.java:86-99,142-167` |
| The roadmap marks dynamic querying as in progress, and marks global exception handling as upcoming. | Seven optional filters are built by `ProductSpecification`; `GlobalExceptionHandler` already exists. | `README.md:519,530,625-632`; `backend/src/main/java/almora/almorafinal/specification/ProductSpecification.java:13-115`; `backend/src/main/java/almora/almorafinal/common/exception/GlobalExceptionHandler.java:11-48` |
| The root README badge claims Java 21. | Maven sets `java.version` to 17. | `README.md:5`; `backend/pom.xml:30` |
| The root README presents itself as a “production-grade” / “production-ready” platform. | The code has material gaps: no JWT/API role enforcement; password reset is explicitly a stub; order placement trusts the presence of a payment-intent ID and does not create order items. Treat the phrase as aspiration, not a verified production-readiness claim. | `README.md:1,20,54`; `backend/src/main/java/almora/almorafinal/Controller/AuthController.java:60-72`; `backend/src/main/java/almora/almorafinal/Controller/OrderController.java:33-55` |

## Corrected README section to paste

Replace the current authentication/security status and outdated implementation-status bullets with a section like this:

```markdown
## Current implementation status

Almora is a React and Spring Boot e-commerce application backed by MySQL, with Redis configured for product-list caching and Stripe PaymentIntent endpoints. The backend currently has 29 mapped REST endpoints and 10 JPA entities; the frontend contains 13 page components.

Implemented backend features include product CRUD, seven optional product filters using JPA Specifications, pageable/sortable product listings, a PageResponse DTO, cart endpoints, review endpoints, order endpoints, address/contact endpoints, and a global exception handler. Product-list cache entries use a configured five-minute TTL and are evicted on product create, update, and delete. Product-list review averages and counts use a grouped query.

Authentication is currently limited to login/password checking with BCrypt password hashing. JWT issuance, backend API authentication, and role-based authorization are not implemented. Password reset is a stub. Stripe PaymentIntent creation and retrieval are implemented, but order placement does not verify the payment with Stripe before marking an order PAID, and it does not turn cart items into order items. This project is actively under development and is not yet production-ready.
```

Evidence: endpoint/entity counts and feature implementation are documented above; BCrypt is configured in `backend/src/main/java/almora/almorafinal/Config/SecurityConfig.java:8-13` and used by `Services/UserService.java:30-53`; the Stripe limitation is visible in `Controller/OrderController.java:33-55`.

## Honest “not built yet” list

- **JWT and backend API access control:** login returns user data, not a JWT; API methods have no backend authentication or roles (`Controller/AuthController.java:33-56`; `Config/SecurityConfig.java:8-13`; `Entities/User.java:21-49`).
- **Password-reset workflow:** `/api/auth/resetPassword` returns a stub message instead of creating and validating a reset token (`Controller/AuthController.java:60-72`).
- **Reliable email verification:** registration generates and emails a token but does not persist it (`Services/UserService.java:30-45`); `tokenRepository` is declared but not assigned in the constructor, then dereferenced by `verifyUser` (`Services/UserService.java:21-28,86-88`).
- **Safe payment-to-order confirmation:** order placement sets `PAID` from the presence of an ID without checking Stripe status (`Controller/OrderController.java:38-55`).
- **Cart-to-order item transfer and stock reservation:** order creation does not build order items from the cart or reserve/decrement stock (`Controller/OrderController.java:47-55`; `Entities/Order.java:17-27`; `Entities/OrderItem.java:13-19`).
- **Review-driven cache invalidation:** product cache eviction is attached to product create/update/delete, not review writes (`Services/ProductService.java:86-99,142-167`; `Services/ReviewService.java:30-48`).
- **Production hardening:** no production readiness can be inferred from this source audit; in particular, `UserService.registerUser` prints the raw password to standard output (`Services/UserService.java:30-37`).
