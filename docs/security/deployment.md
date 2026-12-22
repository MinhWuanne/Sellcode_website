# Deployment and Security Notes

1. Deploy `apps/marketplace` and `apps/admin` as separate frontend artifacts.
2. Deploy `apps/api` separately; configure strict CORS origins for both frontends.
3. Do not expose the repository root, source directories, environment files or private archives through a static web server.
4. Keep the repository private if source confidentiality is required. Public visibility exposes all committed source.
5. Enforce Admin authentication and authorization on every protected API route. Do not rely on obscurity of an Admin URL.
6. Store secrets in deployment secret managers; never commit real credentials.
7. Add MFA, rate limits, secure session cookies, CSRF protection where applicable, audit trails, encrypted backups and tested restore procedures before production.
8. Use private object storage and short-lived signed URLs for purchased source archives.
