# SplitMate implementation plan

## Existing architecture

SplitMate is a React 19 + TypeScript + Vite frontend in `frontend/` and a Spring Boot 3.4 + JDBC + Flyway backend in `backend/`. MySQL stores users, groups, memberships, expenses, exact participant shares, settlements, notifications, and activity records. The current application uses bearer tokens backed by SHA-256 token hashes and BCrypt password hashes.

## Implementation approach

Preserve the existing API, schema, visual identity, and server-side money model. Make focused changes that improve correctness, accessibility, responsive behavior, and documentation before adding new persistence models. The frontend remains server-synchronized after every mutation; financial calculations continue to use integer paise in TypeScript and `BigDecimal` in Java.

The current pass extends the existing architecture with persisted profile editing, authenticated password changes, and secure one-time group invitations. Invitation URLs carry an opaque random token; only its SHA-256 hash is stored, with a seven-day expiry and transactional single-use acceptance. Password reset remains explicitly blocked because no email provider or delivery configuration is present; the UI must never imply that a reset email was sent. Advanced features that need new workflows or external services (receipt OCR, uploads, multi-currency, budgets, and payment gateways) remain documented rather than simulated.

## Design direction

- **Movement:** restrained fintech operations dashboard with Linear/Stripe-level information hierarchy.
- **Core principles:** calm dark surfaces, high signal-to-noise, consistent controls, and explicit financial feedback.
- **Color philosophy:** charcoal surfaces keep attention on balances; muted green signals healthy or owed-to-you states; warm red is reserved for debt and destructive actions.
- **Layout paradigm:** persistent workspace rail with content panels that collapse into a single-column mobile flow.
- **Signature elements:** compact balance cards, precise paise-aware amounts, and understated green activity visualization.
- **Interaction philosophy:** every mutation is disabled while pending, reloads from the API, and reports success only after persistence succeeds.
- **Typography:** DM Sans for compact UI copy and Manrope for numeric and display hierarchy.
- **Brand essence:** a calm shared-money workspace for friends, households, and trips; practical, trustworthy, and precise.

## Priorities

1. Keep frontend build and ledger tests green while tightening client/server validation parity.
2. Preserve existing core flows: auth, groups, member additions, equal-split expenses, balances, settlements, CSV export, and activity feed.
3. Support account profile updates, authenticated password changes, and secure invitation-link preview/acceptance without introducing fake password-reset delivery.
4. Improve responsive and accessible UI behavior without replacing the current dark/green identity.
5. Expand the backend only when a feature can be persisted and tested end-to-end; do not fabricate unavailable integrations.
6. Keep README and TODO status aligned with what is actually implemented.
