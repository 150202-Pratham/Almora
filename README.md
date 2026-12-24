# Almora

Almora is a full-stack fashion e-commerce web app. Customers can browse and search products, add items to a cart, place orders, and leave reviews. Admins can manage products and order status.

The project is a learning project built like a small production system: layered backend, JWT auth, input validation, database indexes, transactional order logic, and tests.

## Tech stack

| Layer | Tools |
|---|---|
| Backend | Java 17+ (tested on JDK 24), Spring Boot 3.5.7, Spring Web, Spring Data JPA / Hibernate, Spring Security, Spring Validation, Spring Mail, Spring Data Redis (optional cache), Actuator |
| Auth | JWT (jjwt 0.12.6, HS256), BCrypt password hashing |
| Database | MySQL 8 |
| Payments | Stripe (existing checkout path), Razorpay Java SDK 1.4.10 (TEST mode, backend endpoints) |
| Storage | Cloudinary (free plan, default in production) or S3-compatible storage via MinIO Java client 8.6.0 (local MinIO, Cloudflare R2, AWS S3) for product images |
| API docs | springdoc-openapi (Swagger UI) |
| Frontend | React 19, Vite 7, React Router 7, Axios, Tailwind CSS 3, Stripe React SDK |
| Tests | JUnit 5, Mockito, MockMvc (Spring Boot Test) |

## Features

### Customer
- Register, log in, email verification token, profile and password update.
- Product list with paging, sorting, search, and filters (category, subcategory, brand, color, price range).
- Product details with rating and reviews; add review.
- Cart: view, add, update quantity, remove, clear.
- Place order from the cart; view order history and order details; cancel an order before it ships.
- Stripe card checkout in the React frontend.
- Contact form endpoint.

### Admin
- Create, update, and delete products (ADMIN role).
- Upload product images to S3-compatible storage (ADMIN role): `POST /api/products/images` (multipart `file`), returns `{"url": ...}`.
- View all orders and change order status (ADMIN role).
- Order status follows a fixed lifecycle: `PENDING` -> `PAID` -> `SHIPPED` -> `DELIVERED`, or `CANCELLED` before shipment. A cancel restores product stock once.

### Security and hardening
- Stateless API: login returns a signed JWT with user id, email, and role.
- `USER` / `ADMIN` roles. Product writes and `/api/orders/admin/**` require `ADMIN`.
- BCrypt password hashing.
- Request DTOs with Bean Validation on product, address, contact, auth, and order bodies.
- One JSON error format for all errors: `{ "status", "error", "message", "timestamp", "errors"? }`.
- Login rate limit: 5 failed attempts per IP + email per 60 seconds, then `429`.
- CORS limited to configured frontend origins.
- Secrets come from environment variables (`.env` is git-ignored).

### Database and order logic
- Indexes on `products` for category, category + subcategory, price, brand, and active flag.
- Stock decrement is one conditional `UPDATE ... WHERE stock >= :quantity` inside a `@Transactional` order placement, so two orders cannot oversell the last item.
- Razorpay TEST-mode endpoints: create order, verify checkout signature, and signed webhook. A unique `razorpay_payment_id` plus a status check make repeated verify/webhook calls safe.

## Architecture and flow

```
React (Vite)  --axios, Bearer token-->  Spring Security filter chain (CORS, JWT filter)
                                              |
                                              v
                                        Controller (validation, DTOs)
                                              |
                                              v
                                        Service (@Transactional, rules)
                                              |
                                              v
                                        Repository (Spring Data JPA, @Query)
                                              |
                                              v
                                        MySQL 8  (Redis cache is optional)
```

Example order flow:

```
POST /api/orders/place
  -> validate request
  -> for each cart item: UPDATE products SET stock = stock - q WHERE id = ? AND stock >= q
     (0 rows -> 400 "Insufficient stock", transaction rolls back)
  -> save order + items, clear cart, send email
  -> return 201 with order id, status PENDING, total
```

Project structure:

```
backend/
  src/main/java/almora/almorafinal/
    Config/        SecurityConfig, JwtService, JwtAuthFilter, CorsConfig, LoginRateLimiter, RedisConfig
    Controller/    REST controllers
    DTO/           request and response DTOs
    Entities/      JPA entities
    Repository/    Spring Data repositories
    Services/      business logic
    specification/ product filter specification
    common/        GlobalExceptionHandler, custom exceptions, validation helpers
frontend/
  src/api/         axios client, auth, cart, order, payment services
  src/components/  shared UI
  src/context/     auth, cart, theme
  src/pages/       route pages
docs/
  PROJECT_NOTES.md  per-task notes: changes, test steps, interview answers, limits
  01-audit.md       initial audit
```

## API list

Base URL locally: `http://localhost:8081`. All responses are JSON. Errors use one shape: `{status, error, message, timestamp, errors?}`.

"Public" means no token is required at the HTTP layer. Several older endpoints still identify the user with an `email` query parameter or body field, not with the token. Do not treat that as production-grade authorization.

### Auth - `/api/auth` (public)
| Method | Path | Body / query | Notes |
|---|---|---|---|
| POST | `/login` | `{email, password}` | Returns `token`, `tokenType: "Bearer"`, `user`. Wrong password -> `401`; 6th failed try in 60s -> `429`. |
| POST | `/resetPassword` | `{email}` | Returns a generic message. |
| GET | `/verify-email` | `?token=...` | Verifies a registration token. |

### Users - `/api/users`
| Method | Path | Body / query | Auth |
|---|---|---|---|
| POST | `/register` | `{name, email, password}` (password >= 6 chars) | Public |
| GET | `/byEmail` | `?email=` | Public |
| PUT | `/{id}` | `{name, email, phone, password}` | Public (no token check) |
| PUT | `/{id}/password` | `{currentPassword, newPassword}` | Public (no token check) |

### Products - `/api/products`
| Method | Path | Body / query | Auth |
|---|---|---|---|
| GET | `/` | `page`, `size`, `sort` (`field,asc\|desc`), `search` (alias `keyword`), `category` (`MEN`/`WOMEN`), `subCategory`, `brand`, `color`, `minPrice`, `maxPrice` | Public |
| GET | `/{id}` | - | Public |
| POST | `/` | `ProductRequest`: `name`, `category`, `subCategory`, `price`, `stock`, `description`, `imageUrls`, optional `brand`, `color`, `sizes`, `active` | ADMIN |
| PUT | `/{id}` | `ProductRequest` | ADMIN |
| DELETE | `/{id}` | - | ADMIN |
| POST | `/images` | multipart `file` (JPEG/PNG/WebP, max 5 MB) | ADMIN; returns `{"url": ...}` with `201` |

Product list returns a page object: `content`, `page`, `size`, `totalElements`, `totalPages`, `first`, `last`.

### Reviews - `/api/reviews`
| Method | Path | Body / query | Auth |
|---|---|---|---|
| POST | `/addReview` | review body (`ReviewCreateRequest`) | Public |
| GET | `/product/{productId}` | - | Public |
| GET | `/product/{productId}/summary` | - | Public |

### Cart - `/api/cart`
| Method | Path | Query | Auth |
|---|---|---|---|
| GET | `/` | `email` | Public |
| POST | `/add` | `email`, `productId`, `quantity` (>= 1) | Public |
| PUT | `/update` | `email`, `productId`, `quantity` | Public |
| DELETE | `/remove` | `email`, `productId` | Public |
| DELETE | `/clear` | `email` | Public |

### Addresses - `/api/addresses`
| Method | Path | Body | Auth |
|---|---|---|---|
| POST | `/user/{userId}` | `AddressRequest` | Public |
| GET | `/user/{userId}` | - | Public |
| DELETE | `/{addressId}` | - | Public |

### Orders - `/api/orders`
| Method | Path | Body / query | Auth |
|---|---|---|---|
| POST | `/place` | `{email, shippingAddress, paymentMethod, paymentIntentId?}` | Public |
| GET | `/history` | `?email=` | Public |
| GET | `/get/{id}` | `?email=` | Public |
| PUT | `/{id}/status` | `?status=CANCELLED&email=` | Customer cancel only |
| GET | `/admin/all` | - | ADMIN |
| PUT | `/admin/{id}/status` | `?status=` | ADMIN; follows allowed transitions |

### Payments - `/api/payment`
| Method | Path | Body | Auth |
|---|---|---|---|
| POST | `/create-intent` | `{amount, currency}` | Public (Stripe) |
| GET | `/verify/{paymentIntentId}` | - | Public (Stripe) |
| POST | `/razorpay/create-order` | `{orderId}` or `{amount, currency, receipt}` | Public (Razorpay TEST mode) |
| POST | `/razorpay/verify-signature` | `{razorpayOrderId, razorpayPaymentId, razorpaySignature}` | Public; HMAC checked |
| POST | `/razorpay/webhook` | raw JSON body + `X-Razorpay-Signature` header | Public; signature checked |

### Contact and health
| Method | Path | Body | Auth |
|---|---|---|---|
| POST | `/api/contact` | `{name, email, phone?, subject, message}` | Public |
| GET | `/actuator/health` | - | Public |

Swagger UI: `http://localhost:8081/swagger-ui/index.html` (OpenAPI JSON at `/v3/api-docs`).

## Environment setup

The backend reads `backend/.env` automatically (`spring.config.import=optional:file:.env[.properties]`). Copy `backend/.env.example` to `backend/.env` and fill the values. Do not commit `.env`.

### Backend variables
| Variable | Required | Default | Meaning |
|---|---|---|---|
| `DB_URL` | Yes | - | JDBC URL, e.g. `jdbc:mysql://localhost:3306/almora` |
| `DB_USERNAME` | Yes | - | MySQL user |
| `DB_PASSWORD` | Yes | - | MySQL password |
| `JWT_SECRET` | Yes | - | Signing secret, at least 32 characters. App fails at startup if missing or short. |
| `JWT_EXPIRATION_MS` | No | `86400000` | Token lifetime (24 hours) |
| `SERVER_PORT` | No | `8081` | Backend port |
| `JPA_DDL_AUTO` | No | `update` | Hibernate schema mode |
| `CORS_ALLOWED_ORIGINS` | No | `http://localhost:3000,http://localhost:5173` | Comma-separated frontend origins |
| `FRONTEND_URL` | No | `http://localhost:3000` | Used in email links |
| `CONTACT_EMAIL` | No | `support@almorafashion.com` | Contact inbox |
| `BREVO_API_KEY` / `MAIL_FROM` / `MAIL_FROM_NAME` | No | empty / empty / `Almora Fashion Store` | Brevo HTTPS API for verification and order emails. `MAIL_FROM` must be a verified sender in Brevo. Leave blank to skip emails. |
| `STRIPE_SECRET_KEY` / `STRIPE_PUBLIC_KEY` | No | empty | Stripe test keys |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | No | empty | Razorpay TEST-mode keys and webhook secret |
| `STORAGE_PROVIDER` | No | `s3` | `s3` or `cloudinary` |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | No | empty | Cloudinary storage for product images. Leave blank to disable uploads. |
| `S3_ENDPOINT` / `S3_ACCESS_KEY` / `S3_SECRET_KEY` / `S3_BUCKET` / `S3_PUBLIC_URL` / `S3_REGION` | No | empty / `almora-products` / empty / `us-east-1` | S3-compatible object storage for product images (used when `STORAGE_PROVIDER=s3`). Leave blank to disable uploads. |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` / `REDIS_SSL_ENABLED` | No | `localhost` / `6379` / empty / `false` | Optional cache. Set `REDIS_SSL_ENABLED=true` for Upstash (TLS). |
| `JPA_SHOW_SQL` / `HIBERNATE_SQL_LOG` | No | `false` / `WARN` | SQL logging |

### Frontend variables (`frontend/.env`)
| Variable | Meaning |
|---|---|
| `VITE_API_URL` | Backend API base, e.g. `http://localhost:8081/api`. Defaults to that value if unset. |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe publishable test key for the checkout page |

## Run locally

Prerequisites: JDK 17 or newer, MySQL 8, Node.js 20+ (or a current LTS), npm.

**1. Database**

```sql
CREATE DATABASE almora;
```

**2. Backend**

```bash
cd backend
cp .env.example .env
# edit .env: DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET (32+ chars)
./mvnw spring-boot:run
```

On JDK 23 and newer, Lombok needs this flag: `./mvnw -Dmaven.compiler.proc=full spring-boot:run`. On Windows use `mvnw.cmd`.

Hibernate creates or updates tables and product indexes on startup (`JPA_DDL_AUTO=update`). Check `GET http://localhost:8081/actuator/health`.

**3. Make an admin**

Register a user through the API or the app, then run this in MySQL and log in again:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';
```

The role is inside the JWT, so an old token keeps the old role until the user logs in again. There is no self-promotion endpoint.

**4. Frontend**

```bash
cd frontend
npm install
npm run dev
```

Open the printed URL (Vite default is `http://localhost:5173`, which is allowed by the default CORS list).

**5. Tests**

```bash
cd backend
./mvnw -Dmaven.compiler.proc=full -Dtest=OrderServiceTest,RazorpayServiceTest,ApiControllersWebMvcTest,SecurityRulesTest,UserServiceTest,LoginRateLimiterTest,ImageStorageServiceTest test
```

55 tests pass in this focused suite. Drop the `-Dmaven.compiler.proc=full` flag on JDK 17-22.

## Screenshots

Placeholders - add the image files before publishing this README.

| Screen | File to add |
|---|---|
| Home | `docs/screenshots/home.png` |
| Product listing with filters | `docs/screenshots/products.png` |
| Product details and reviews | `docs/screenshots/product-details.png` |
| Cart | `docs/screenshots/cart.png` |
| Checkout | `docs/screenshots/checkout.png` |
| Orders | `docs/screenshots/orders.png` |

```
![Home](docs/screenshots/home.png)
![Products](docs/screenshots/products.png)
```

## Live demo

Placeholder - replace with real links after deployment.

- Frontend: `https://your-frontend.example.com`
- Backend health: `https://your-backend.example.com/actuator/health`
- Swagger UI: `https://your-backend.example.com/swagger-ui/index.html`

Test-mode login for reviewers: add a demo user here after deployment. Never put an admin password in the README.

## Deployment checklist (free tiers)

Use test keys only. Set secrets in the host dashboard, not in the repository. Do not upload `.env`.

### 1. Database - Aiven or Railway MySQL
- [ ] Create a MySQL service (Aiven free plan or Railway MySQL).
- [ ] Copy host, port, database name, user, and password.
- [ ] Build `DB_URL`. Example: `jdbc:mysql://<host>:<port>/<database>?sslMode=REQUIRED`. On Aiven the default database is `defaultdb`; on Railway it is `railway`.
- [ ] If the provider has an IP allowlist or firewall, allow the backend host, or use its public endpoint with TLS.
- [ ] Keep `JPA_DDL_AUTO=update` for the first deploy so Hibernate creates tables and indexes. After the schema is stable, you can switch to `validate`.
- [ ] After deploy: register a user, run `UPDATE users SET role = 'ADMIN' WHERE email = '...';` in the provider console, then log in again.

### 2. Backend - Render or Railway
- [ ] Create a Web Service from this repository. Root directory: `backend`.
- [ ] Build command: `./mvnw -DskipTests package` (or `mvn -DskipTests package`). Or use `backend/Dockerfile` (multi-stage) for Render/Railway.
- [ ] Start command: `java -jar target/AlmoraFinal-0.0.1-SNAPSHOT.jar`.
- [ ] Set env vars: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (32+ chars), `CORS_ALLOWED_ORIGINS=https://<frontend-domain>`, `FRONTEND_URL=https://<frontend-domain>`.
- [ ] Port: the app reads `SERVER_PORT`. If the host assigns a port through `PORT`, set `SERVER_PORT` to the same value.
- [ ] Optional: add `BREVO_API_KEY` and `MAIL_FROM` (Brevo HTTPS API; SMTP ports are blocked on free Render services), `STRIPE_SECRET_KEY`, and `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` (TEST mode).
- [ ] Health check path: `/actuator/health`.
- [ ] Note: free instances sleep after a period of inactivity, so the first request after a pause is slow.
- [ ] Check `GET https://<backend>/api/products?page=0&size=2` returns products.

### 3. Frontend - Vercel or Netlify
- [ ] Import the repository. Root directory: `frontend`.
- [ ] Build command: `npm run build`. Output directory: `dist`.
- [ ] Env vars: `VITE_API_URL=https://<backend>/api`, `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...`.
- [ ] Add a single-page-app rewrite so React Router routes work on refresh:
  - Vercel: rewrite all paths to `/index.html`.
  - Netlify: add a `_redirects` file with `/* /index.html 200`.
- [ ] Set the backend `CORS_ALLOWED_ORIGINS` and `FRONTEND_URL` to the final frontend URL, then redeploy the backend.
- [ ] Optional: set the Razorpay dashboard webhook URL to `https://<backend>/api/payment/razorpay/webhook` with the matching secret.

### 4. Final checks
- [ ] Open the frontend URL, register, log in, browse products, and add to cart.
- [ ] Keep Stripe and Razorpay in test mode. Do not claim live payments work.

## Resume bullets

- Built a full-stack fashion e-commerce app with Spring Boot 3, MySQL 8, and React 19, with product search and filters, cart, checkout, orders, reviews, and email verification.
- Secured the REST API with stateless JWT authentication and USER/ADMIN roles, BCrypt passwords, DTO validation with one JSON error format, and an in-memory login rate limit.
- Made order placement safe against overselling with an atomic stock update, enforced order status transitions with stock restore on cancel, added Razorpay test-mode signature and webhook checks, added admin-only product image upload to S3-compatible storage, and covered the rules with 55 unit and MockMvc tests.

## Known limits

Read these before you describe the project in an interview.

- Only product writes and `/api/orders/admin/**` require `ADMIN`. Other endpoints are open at the HTTP layer and use `email` in a query parameter or body to find the user. Do not claim "all endpoints are secured".
- JWT logout is client-side only. There are no refresh tokens or token revocation.
- The login rate limiter is in memory per server instance and resets on restart.
- Redis is optional. If Redis is not reachable, the app still serves reads from MySQL.
- The React frontend uses Stripe for checkout. Razorpay endpoints are backend-only and tested with curl and generated signatures, not with the real Razorpay checkout or dashboard webhook.
- `LIKE '%text%'` product search does not use an index; product indexes help category, brand, price, and active filters.
- Cancel changes status and restores stock only. It does not issue a refund.
- No CI pipeline or load test is included. A Dockerfile and Render/Vercel config are included for free-tier deployment.
- Free-tier hosting checklist is included, but the app is not deployed yet.

## Project notes

`docs/PROJECT_NOTES.md` has the details of each improvement task: files changed, curl test steps, why it matters, a 60-second interview answer, follow-up questions, and claims to avoid.

## License

MIT
