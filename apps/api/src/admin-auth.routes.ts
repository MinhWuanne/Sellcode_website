import { Router, type Request, type RequestHandler } from "express";
import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import { AccountRole, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const router = Router();
router.use((_request, response, next) => { response.setHeader("Cache-Control", "no-store"); next(); });
const COOKIE_NAME = "sellcode_admin_session";
const SESSION_HOURS = 8;
const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:5173,http://localhost:5174")
  .split(",").map((value) => value.trim()).filter(Boolean);
const adminRoles = new Set<AccountRole>([
  AccountRole.SUPER_ADMIN, AccountRole.PRODUCT_MANAGER, AccountRole.PRICING_MANAGER,
  AccountRole.ORDER_MANAGER, AccountRole.SUPPORT, AccountRole.DEVELOPER
]);

type AdminAccount = { id: string; email: string; role: AccountRole };
type AuthenticatedRequest = Request & { admin?: AdminAccount };

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function readCookie(request: Request, name: string): string | undefined {
  const raw = request.headers.cookie;
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }
  return undefined;
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/admin",
    maxAge: SESSION_HOURS * 60 * 60 * 1000
  };
}

function requireSameOrigin(request: Request, response: import("express").Response, next: import("express").NextFunction) {
  const origin = request.get("origin");
  if (!origin || !allowedOrigins.includes(origin) || request.get("x-csrf-protection") !== "1") {
    response.status(403).json({ error: { code: "CSRF_REJECTED", message: "Yêu cầu không hợp lệ." } });
    return;
  }
  next();
}

const attempts = new Map<string, number[]>();
function loginRateLimit(request: Request, response: import("express").Response, next: import("express").NextFunction) {
  const now = Date.now();
  const key = request.ip ?? "unknown";
  const recent = (attempts.get(key) ?? []).filter((timestamp) => now - timestamp < 15 * 60 * 1000);
  if (recent.length >= 10) {
    response.status(429).json({ error: { code: "LOGIN_RATE_LIMIT", message: "Quá nhiều lần đăng nhập. Vui lòng thử lại sau 15 phút." } });
    return;
  }
  recent.push(now);
  attempts.set(key, recent);
  next();
}

async function loadAdmin(request: AuthenticatedRequest) {
  const token = readCookie(request, COOKIE_NAME);
  if (!token || token.length > 128) return null;
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash: digest(token) },
    include: { account: { select: { id: true, email: true, role: true } } }
  });
  if (!session) return null;
  if (session.expiresAt <= new Date() || !adminRoles.has(session.account.role)) {
    await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  request.admin = session.account;
  return session.account;
}

export const requireAdminMutation: RequestHandler = (request, response, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) { next(); return; }
  requireSameOrigin(request, response, next);
};

export const requireAdmin: RequestHandler = async (request, response, next) => {
  try {
    const account = await loadAdmin(request as AuthenticatedRequest);
    if (!account) {
      response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Vui lòng đăng nhập Admin." } });
      return;
    }
    next();
  } catch (error) { next(error); }
};

export function requireAdminRoles(...roles: AccountRole[]): RequestHandler {
  return (request, response, next) => {
    const account = (request as AuthenticatedRequest).admin;
    if (!account) {
      response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Vui lòng đăng nhập Admin." } });
      return;
    }
    if (!roles.includes(account.role)) {
      response.status(403).json({ error: { code: "FORBIDDEN", message: "Tài khoản không có quyền thực hiện thao tác này." } });
      return;
    }
    next();
  };
}

router.post("/login", requireSameOrigin, loginRateLimit, async (request, response, next) => {
  try {
    const email = typeof request.body?.email === "string" ? request.body.email.trim().toLowerCase() : "";
    const password = typeof request.body?.password === "string" ? request.body.password : "";
    if (!email || !password || email.length > 254 || password.length > 128) {
      response.status(400).json({ error: { code: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không hợp lệ." } });
      return;
    }
    const account = await prisma.account.findUnique({ where: { email } });
    const validPassword = account ? await argon2.verify(account.passwordHash, password).catch(() => false) : false;
    if (!account || !validPassword || !adminRoles.has(account.role)) {
      response.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không chính xác." } });
      return;
    }
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
    await prisma.adminSession.create({ data: { tokenHash: digest(token), accountId: account.id, expiresAt } });
    response.cookie(COOKIE_NAME, token, cookieOptions());
    response.json({ data: { id: account.id, email: account.email, role: account.role, expiresAt } });
  } catch (error) { next(error); }
});

router.get("/me", async (request, response, next) => {
  try {
    const account = await loadAdmin(request as AuthenticatedRequest);
    if (!account) {
      response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Chưa đăng nhập." } });
      return;
    }
    response.json({ data: account });
  } catch (error) { next(error); }
});

router.post("/logout", requireSameOrigin, async (request, response, next) => {
  try {
    const token = readCookie(request, COOKIE_NAME);
    if (token) await prisma.adminSession.deleteMany({ where: { tokenHash: digest(token) } });
    const { maxAge: _maxAge, ...clearOptions } = cookieOptions();
    response.clearCookie(COOKIE_NAME, clearOptions);
    response.status(204).end();
  } catch (error) { next(error); }
});

export const adminAuthRouter = router;
