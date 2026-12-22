# Admin authentication and RBAC

## Initial Super Admin setup

1. Pull the latest `develop` branch and install dependencies with `npm.cmd install`.
2. Apply the database migration and regenerate Prisma Client:
   `npx.cmd prisma migrate dev --schema prisma/schema.prisma`
   `npm.cmd run db:generate`
3. Set `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` temporarily in the root `.env` file. Use a unique password with at least 14 characters.
4. Run `npm.cmd run admin:bootstrap` once.
5. Remove both bootstrap variables from `.env` immediately after successful creation.
6. Start the application and sign in at the Admin app on port 5174.

Bootstrap is intentionally one-shot: it refuses to overwrite an existing account and refuses to create another Super Admin when one already exists. There is no public Admin registration or password-reset endpoint.

## Session controls

- Password hashes use Argon2id.
- Sessions use 256-bit random bearer tokens. Only SHA-256 token digests are stored in PostgreSQL.
- Session expiry is 8 hours; the browser cookie is HttpOnly, SameSite=Strict, scoped to `/api/admin`, and Secure in production.
- Logout revokes the database session.
- Mutating auth requests require an allow-listed Origin and `X-CSRF-Protection: 1`.
- Login attempts are limited to 10 per IP per 15 minutes in this single API process.

## Roles

| Role | Intended scope |
| --- | --- |
| SUPER_ADMIN | Full platform administration and role management |
| PRODUCT_MANAGER | Feature, dependency, Theme and catalog content |
| PRICING_MANAGER | Prices, bundles, discounts and pricing rules |
| ORDER_MANAGER | Orders, payments and fulfillment |
| SUPPORT | Customer support and read-only customer/order context |
| DEVELOPER | Technical configuration, integration and diagnostics |
| CUSTOMER | Marketplace account; no Admin access |

Use `requireAdmin` and then `requireAdminRoles(...roles)` on every future protected Admin API route. The role checks must run on the server; hiding controls in React is not authorization.

## Production hardening still required

- Move login throttling to a shared Redis/database-backed limiter before running multiple API instances; the current limiter is process-local.
- Add MFA/passkeys, recovery workflow, account disable/revoke-all-sessions, and audit events before production launch.
- Add explicit permission policies to each write route and audit sensitive mutations.
- Set production `CORS_ORIGINS` to the exact Admin and Marketplace origins. Use HTTPS so the Secure cookie is active.
- Add periodic cleanup for expired sessions and monitoring for repeated login failures.
