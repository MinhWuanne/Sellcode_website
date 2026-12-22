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
- Every state-changing Admin request (login, logout, Feature, Bundle and Theme mutations) requires an allow-listed Origin and `X-CSRF-Protection: 1`. Read-only GET/HEAD requests do not require the CSRF header.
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

Use `requireAdmin` and then `requireAdminRoles(...roles)` on every protected Admin API route. The role checks must run on the server; hiding controls in React is not authorization.

## Feature Manager API

All endpoints are mounted under `/api/admin/catalog` and require a valid Admin session.

| Endpoint | Permission | Purpose |
| --- | --- | --- |
| GET `/features` | Any Admin role | Read all Features, including drafts and archived records |
| POST `/features` | SUPER_ADMIN, PRODUCT_MANAGER | Create a Feature as DRAFT; initial price is zero |
| PATCH `/features/:id` | SUPER_ADMIN, PRODUCT_MANAGER | Edit Feature metadata |
| PATCH `/features/:id/price` | SUPER_ADMIN, PRICING_MANAGER | Change Feature price |
| PATCH `/features/:id/status` | SUPER_ADMIN | Publish, unpublish to draft, or archive |
| POST `/features/:id/dependencies` | SUPER_ADMIN, PRODUCT_MANAGER | Add a required Feature dependency; cycle checks run server-side |
| DELETE `/features/:id/dependencies/:dependencyId` | SUPER_ADMIN, PRODUCT_MANAGER | Remove a dependency edge |

Feature deletion is intentionally replaced by archival so existing Bundles and projects are not broken. A Feature is created as DRAFT and is not visible to Marketplace until a Super Admin publishes it. Pricing and content permissions are separate.

Dependency Manager supports adding and removing mandatory dependency edges from the Feature table. The API checks the full current dependency graph inside a serializable transaction and rejects self-dependencies, missing Features, duplicate edges, and cycles. Each relationship is identified independently from the required Feature ID so the correct edge can be removed.

## Production hardening still required

- Move login throttling to a shared Redis/database-backed limiter before running multiple API instances; the current limiter is process-local.
- Add MFA/passkeys, recovery workflow, account disable/revoke-all-sessions, and audit events before production launch.
- Add explicit permission policies to each write route and audit sensitive mutations.
- Set production `CORS_ORIGINS` to the exact Admin and Marketplace origins. Use HTTPS so the Secure cookie is active.
- Add periodic cleanup for expired sessions and monitoring for repeated login failures.


## Bundle Manager API

All endpoints are mounted under `/api/admin/catalog/bundles` and require an Admin session.

| Endpoint | Permission | Purpose |
| --- | --- | --- |
| GET `/bundles` | Any Admin role | Read all Bundles, including drafts and archived records |
| POST `/bundles` | SUPER_ADMIN, PRODUCT_MANAGER | Create a DRAFT Bundle |
| PATCH `/bundles/:id` | SUPER_ADMIN, PRODUCT_MANAGER | Edit Bundle metadata |
| PUT `/bundles/:id/items` | SUPER_ADMIN, PRODUCT_MANAGER | Replace the Bundle's Feature composition atomically |
| PATCH `/bundles/:id/price` | SUPER_ADMIN, PRICING_MANAGER | Set the Bundle price |
| PATCH `/bundles/:id/status` | SUPER_ADMIN | Publish or archive a Bundle |

Bundle composition updates validate every Feature ID and reject duplicates. The replacement is transactional, so a failed update does not leave a partially modified Bundle. Archived Features are not offered in the Admin composition selector. A published Bundle must contain at least one Feature, and every included Feature must also be published. Published Features cannot be unpublished while a published Bundle or another published Feature depends on them; update those catalog references first. Bundle pricing remains independent of retail Feature prices; the pricing optimizer calculates the best purchasable mix at checkout time.


## Theme Manager API

All endpoints are mounted under `/api/admin/catalog/themes` and require an Admin session.

| Endpoint | Permission | Purpose |
| --- | --- | --- |
| GET `/themes` | Any Admin role | Read all Theme Packages, including drafts and archived records |
| POST `/themes` | SUPER_ADMIN, PRODUCT_MANAGER | Create a DRAFT Theme Package with project types and JSON manifest |
| PATCH `/themes/:id` | SUPER_ADMIN, PRODUCT_MANAGER | Edit Theme metadata, project types, preview image and manifest |
| PATCH `/themes/:id/price` | SUPER_ADMIN, PRICING_MANAGER | Set Theme price |
| PATCH `/themes/:id/status` | SUPER_ADMIN | Publish or archive a Theme |

Theme preview images must use HTTPS. A Theme cannot be published without at least one supported project type and a JSON object manifest. The current Admin form creates the metadata and an empty manifest; richer Theme Package authoring (tokens, layouts, components, templates, assets and version compatibility) remains a separate implementation phase. A published Theme must declare at least one project type and contain a JSON object manifest.
