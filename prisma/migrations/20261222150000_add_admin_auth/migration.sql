-- Preserve existing ADMIN accounts by promoting them to SUPER_ADMIN.
ALTER TYPE "AccountRole" RENAME VALUE 'ADMIN' TO 'SUPER_ADMIN';
ALTER TYPE "AccountRole" ADD VALUE 'PRODUCT_MANAGER';
ALTER TYPE "AccountRole" ADD VALUE 'PRICING_MANAGER';
ALTER TYPE "AccountRole" ADD VALUE 'ORDER_MANAGER';
ALTER TYPE "AccountRole" ADD VALUE 'SUPPORT';
ALTER TYPE "AccountRole" ADD VALUE 'DEVELOPER';

CREATE TABLE "AdminSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdminSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminSession_tokenHash_key" ON "AdminSession"("tokenHash");
CREATE INDEX "AdminSession_accountId_expiresAt_idx" ON "AdminSession"("accountId", "expiresAt");
CREATE INDEX "AdminSession_expiresAt_idx" ON "AdminSession"("expiresAt");

ALTER TABLE "AdminSession"
ADD CONSTRAINT "AdminSession_accountId_fkey"
FOREIGN KEY ("accountId") REFERENCES "Account"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
