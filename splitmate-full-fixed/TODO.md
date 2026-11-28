# SplitMate delivery checklist

## Delivered and protected

- [x] React/Vite dashboard with responsive dark fintech styling.
- [x] Registration, login, logout, persistent bearer session, and protected API calls.
- [x] BCrypt password hashing and hashed, expiring, revocable auth tokens.
- [x] Group creation and adding existing SplitMate users by email.
- [x] Equal expense splitting with exact stored shares and integer-paise frontend math.
- [x] Server-side `BigDecimal` balance calculation and deterministic settlement suggestions.
- [x] Settlement recording/removal, CSV export, expense search, and activity view.
- [x] Profile editing for name, email, and optional phone number.
- [x] Authenticated password changes with current-password verification and BCrypt validation.
- [x] Secure group invitation links with hashed seven-day tokens, preview, one-time acceptance, and explicit copy UI.
- [x] Frontend ledger regression tests and production build.

## Current pass

- [x] Keep browser amount validation aligned with the backend maximum and decimal rules.
- [x] Add browser-native authentication constraints and clearer invalid-field feedback.
- [x] Add a synchronized route manifest for the dashboard, four workspace views, Settings, and invitation entry path.
- [x] Document the implementation boundary and external-dependency blockers.

## Explicitly incomplete; do not present as production-ready

- [ ] Password reset/email verification (requires a configured email provider and delivery workflow), profile pictures, and account deletion.
- [ ] Member removal/leave flows, roles/admin UI, group editing/archive/delete.
- [ ] Expense edit, unequal/exact/percentage/share-based splitting, multiple payers, receipts, notes, and date editing.
- [ ] Partial/reversible settlements, payment methods, references, and settlement audit history.
- [ ] Persisted notifications and activity audit rows (the schema exists, but current service flows do not write them).
- [ ] Analytics filters, PDF export, and server-backed pagination.
- [ ] Receipt OCR, item-level splitting, recurring expenses, multi-currency, and budgets.
- [ ] Rate limiting, HTTPS termination, and email/push/payment-provider integrations.

## Verification evidence

- Frontend unit tests: pass (6 tests).
- Frontend production build: pass after profile/invitation UI changes.
- Backend Maven tests: pass (13 tests) with Java 17 toolchain.
- Full API E2E: requires MySQL and a running Spring Boot backend with a throwaway database.
