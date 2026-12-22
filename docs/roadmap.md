# Roadmap

## Phase 0 — Foundation
- [x] Monorepo workspaces and app boundaries
- [x] Separate Marketplace and Admin Vite apps
- [x] Express API health endpoint and baseline security headers
- [x] Shared domain package placeholders
- [x] Initial dependency resolver and pricing baseline
- [ ] Install dependencies and run build/typecheck locally

## Phase 1 — Domain and data
- [x] Implement mandatory AND-dependency closure with selected/required states
- [x] Implement exact bundle-vs-retail optimization for up to 18 unowned items
- [x] Add regression tests for dependency chains, shared requirements, cycles, ownership and bundle savings
- [ ] Extend dependency rules with OR groups, conflicts and version constraints
- [ ] Finalize entitlement rules and persistent ownership records
- [x] Complete initial Prisma catalog schema and migration
- [x] Connect Neon PostgreSQL and verify migration status
- [ ] Seed initial catalog data and connect Marketplace API

## Phase 2 — Customer experience
- [ ] Project type selection
- [ ] Interactive feature selector and dependency lamps
- [ ] Theme catalog and live preview
- [ ] Cart, checkout and customer project library

## Phase 3 — Admin and operations
- [ ] Admin authentication, MFA and RBAC
- [ ] Feature, dependency, pricing, bundle and theme management
- [ ] Order, user, project and customization management
- [ ] Audit log and approval workflows

## Phase 4 — Delivery
- [ ] Secure source package generation
- [ ] Per-feature entitlements and signed download links
- [ ] Documentation and deployment guides
- [ ] Security review, backup/restore and production deployment
