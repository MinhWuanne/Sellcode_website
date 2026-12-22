import dotenv from "dotenv";
import { resolve } from "node:path";
dotenv.config({ path: resolve(process.cwd(), "../../.env") });

import argon2 from "argon2";
import { AccountRole, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD in the root .env file.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ADMIN_BOOTSTRAP_EMAIL is not a valid email address.");
  if (password.length < 14 || password.length > 128) throw new Error("Admin password must contain 14–128 characters.");
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await prisma.$transaction(async (transaction) => {
    const existing = await transaction.account.findUnique({ where: { email } });
    if (existing) throw new Error("This email already exists. Bootstrap will not overwrite an existing account.");
    const existingSuperAdmin = await transaction.account.count({ where: { role: AccountRole.SUPER_ADMIN } });
    if (existingSuperAdmin > 0) throw new Error("A Super Admin already exists. Bootstrap is disabled after first creation.");
    await transaction.account.create({ data: { email, passwordHash, role: AccountRole.SUPER_ADMIN } });
  }, { isolationLevel: "Serializable" });
  console.log(`Created initial Super Admin: ${email}`);
  console.log("Remove ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD from .env now.");
}

main().catch((error) => {
  console.error("Admin bootstrap failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
