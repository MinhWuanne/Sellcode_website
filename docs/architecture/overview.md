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
