# SplitMate

Spend together. Split fairly. Settle smarter.

Shared-expense app: sign up, create groups, add friends by email or secure invitation link, add equally split expenses, see who owes whom, record payments, export CSV, edit your profile, and change your password. Everything is stored in MySQL through a Spring Boot REST API, and the React dashboard talks to it.

```
frontend/   React + TypeScript + Vite dashboard
backend/    Spring Boot 3.4 (Java 17) REST API, Flyway schema, MySQL
docs/       Architecture notes
docker-compose.yml, .env.example   Local MySQL
```

## Run it

Requires Docker, JDK 17+, Maven 3.9+ and Node.js 20+. Use three terminals.

```
# 1. database (from the project root)
cp .env.example .env
docker compose up -d mysql

# 2. API on http://localhost:8080 (Flyway creates the tables on first start)
cd backend
mvn spring-boot:run

# 3. dashboard on http://localhost:3000 (Vite forwards /api to port 8080)
cd frontend
npm install
npm run dev
```

Open http://localhost:3000, create an account, then **New group**. To add a friend, they must first sign up; use **+ Add member** with their email or generate a seven-day **Invite link** from a group page. A signed-in recipient can accept the link once.

Spring Boot does not read `.env`. The defaults in `backend/src/main/resources/application.yml` match `.env.example`; if you change a database password, export `DB_URL`, `DB_USER` and `DB_PASSWORD` in the shell that starts Maven. If the API runs somewhere else, start Vite with `API_PROXY_TARGET=http://host:port`, or build with `VITE_API_URL=https://api.example.com` and set `CORS_ORIGINS` on the API.

## API

All routes except register and login need `Authorization: Bearer <token>`. Money is a decimal string such as `"120.50"`. Errors look like `{"error": "message"}`.

| Method and path | Purpose |
|---|---|
| `POST /api/auth/register` `{name,email,password}` | Create account, returns `{token,user}` |
| `POST /api/auth/login` `{email,password}` | Sign in, returns `{token,user}` |
| `POST /api/auth/logout` | Revoke the current token |
| `GET /api/health` | Unauthenticated container readiness check |
| `GET /api/me` | Current user |
| `PATCH /api/me` `{name,email,phone}` | Update the signed-in profile |
| `POST /api/me/password` `{currentPassword,newPassword}` | Change the signed-in password |
| `GET /api/overview` | Your groups, expenses (with stored shares) and settlements |
| `POST /api/groups` `{name,kind}` | Create a group (`kind`: Travel, Home, Other) |
| `POST /api/groups/{id}/members` `{email}` | Add an existing user to the group |
| `POST /api/groups/{id}/invitations` | Create a one-time invitation token expiring in seven days |
| `GET /api/invitations/{token}` | Preview an invitation without authentication |
| `POST /api/invitations/{token}/accept` | Accept an invitation as the signed-in user |
| `POST /api/groups/{id}/expenses` `{title,category,amount,payerId,participantIds}` | Add an equally split expense |
| `DELETE /api/expenses/{id}` | Delete an expense (any group member) |
| `POST /api/groups/{id}/settlements` `{fromId,toId,amount}` | Record a payment |
| `DELETE /api/settlements/{id}` | Remove a recorded payment |
| `GET /api/groups/{id}/balances` | Server-side balances and the suggested payments |

## Money rules

- Integer paise in the frontend, `DECIMAL(19,2)` in MySQL, `BigDecimal` in Java. No floating-point money.
- At most 2 decimal places; amount greater than 0 and at most 99,999,999.99.
- An odd split gives the extra paise to the lowest user ids, so 100.00 between 3 people is 33.34 / 33.33 / 33.33. Each expense stores its exact shares.
- Settlement plans use deterministic creditor/debtor matching: at most `creditors + debtors - 1` payments. It does not claim the global minimum for every input.

## Security notes

Passwords are BCrypt hashed (8 to 72 characters). Login tokens are random, stored only as SHA-256 hashes, expire after 30 days and are revoked on logout. Invitation tokens are random, stored only as SHA-256 hashes, expire after seven days, and are marked used in a transaction. Users only see groups they belong to; other groups answer 404. Password reset is intentionally not fabricated: there is no configured email provider or reset-token delivery workflow, so the current product supports authenticated password changes only. Rate limiting, email verification, HTTPS termination, and payment-provider integrations remain deployment/infrastructure work.

## Tests

```
cd backend && mvn test                    # money logic: balances, settlement plans, share splitting
cd frontend && npm test                   # ledger logic
cd frontend && VITE_API_URL=http://localhost:8080 npm run test:e2e
                                          # full UI journey against a running API (adds test users, use a throwaway database)
```

## Manus deployment

The repository includes a multi-stage `Dockerfile` that builds the Vite dashboard, copies it into the Spring Boot jar, and serves the combined application on `PORT` (3000 by default). The managed deployment contract uses `/api/health` as its unauthenticated health path and routes `/api/*` to the server while serving the dashboard statically. Configure the managed MySQL connection at runtime; do not bake database credentials into the image.
