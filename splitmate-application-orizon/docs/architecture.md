# SplitMate architecture

```
Browser (React + Vite)  --/api-->  Spring Boot (Java 17)  --JDBC-->  MySQL 8.4
```

## Backend (`backend/`)
- **Accounts:** `POST /api/auth/register|login|logout`. Passwords are BCrypt hashed. Sessions are random bearer tokens; only a SHA-256 hash is stored (`auth_token`), tokens expire after 30 days and logout revokes them. There is no Spring Security filter chain: `ApiController` resolves the token on every call and answers 401 itself.
- **Data access:** plain SQL through Spring's `JdbcClient`; Flyway owns the schema (`V1` initial, `V2` auth tokens).
- **Money:** `DECIMAL(19,2)` in MySQL and `BigDecimal` in Java. `ShareSplitter` splits equally in whole cents (leftover cents go to the lowest user ids). `BalanceCalculator` rejects shares that do not add up; `SettlementOptimizer` turns balances into at most `creditors + debtors - 1` payments. Shares are stored per expense, so later rule changes never rewrite history.
- **Authorization:** every group, expense and settlement call checks that the caller is a member of that group. Outsiders get 404, so group ids cannot be probed.
- **Errors:** always `{"error": "message"}` with 400 / 401 / 404 / 409.

## Frontend (`frontend/`)
- `GET /api/overview` returns the caller's groups, expenses (with stored shares) and settlements in one call. Mutations call the API and then reload it, so the server is the source of truth.
- `src/lib/ledger.ts` derives balances and the settlement plan from that data with the same rules as the Java classes. `GET /api/groups/{id}/balances` returns the server's own calculation for other clients.

## Not built yet
Invitation links (members are added by the email of an existing account), notifications, activity log rows, unequal splits, multiple currencies in the UI, password reset, rate limiting.
