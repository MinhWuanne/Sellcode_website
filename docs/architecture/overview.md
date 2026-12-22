# Architecture Overview

## Deployment boundaries
- Marketplace and Admin are independent frontend applications and should be built/deployed separately.
- API is the trusted boundary for authentication, authorization, pricing, dependency validation and order fulfillment.
- Database and private source archives must never be directly exposed to browsers.

## Domain boundaries
- Feature Catalog: versioned business capabilities.
- Dependency Engine: mandatory requirements, cycle detection and compatibility validation.
- Theme Catalog: design tokens, components, page templates and assets, independent from feature business logic.
- Customization: scoped design work and service pricing.
- Commerce: cart, order, payment state and receipts.
- Entitlements: per-feature ownership grants, including grants created by bundle purchases.

## Feature selection states
The UI distinguishes `off`, `selected` and `required`. Ownership is separate: being required by another feature does not mean the customer owns a license.

## Security
Admin authorization is enforced by API middleware and resource-level policy checks. The Admin frontend is not a security boundary. Never ship secrets in Vite variables or client bundles.


## Current Studio Builder prototype

The Marketplace currently contains a deliberately small in-memory catalog to exercise the selection flow.
The dependency engine supports mandatory AND-dependencies and returns `selected` versus `required`
states. Removing a selected root recalculates the closure, so a shared dependency remains enabled
while at least one selected feature still requires it.

The pricing engine compares retail purchases with combinations of overlapping bundles. It excludes
already-owned requested items before optimization and supports up to 18 distinct unowned items per
calculation. The current UI passes no owned entitlements and uses demonstration prices; it is not
yet connected to persistent API catalog data, checkout, or license issuance.

OR-dependencies, conflicts, version constraints, persistent catalog administration, authentication,
and database-backed ownership remain future work.

## Persistent catalog data

The PostgreSQL schema stores Features, mandatory FeatureDependency edges, Bundles and their
component Features, and Themes with a JSON manifest plus supported project types. Catalog
records default to DRAFT; public read endpoints expose PUBLISHED records only.

Public endpoints:
- GET /api/catalog
- GET /api/catalog/features
- GET /api/catalog/bundles
- GET /api/catalog/themes?projectType=...

The API reads catalog data through Prisma. Admin write endpoints and authorization are intentionally
not exposed yet; they will be added after authentication and resource-level permission checks exist.
Prices are stored as integer VND amounts to avoid floating-point currency calculations.
