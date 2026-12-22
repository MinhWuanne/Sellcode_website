import { Router, type Response } from "express";
import { AccountRole, CatalogStatus, Prisma, PrismaClient } from "@prisma/client";
import { requireAdmin, requireAdminMutation, requireAdminRoles } from "./admin-auth.routes.js";
import { validateThemeManifest } from "./theme-manifest.js";

const prisma = new PrismaClient();
export const adminCatalogRouter = Router();

const productManagers = [AccountRole.SUPER_ADMIN, AccountRole.PRODUCT_MANAGER];
const pricingManagers = [AccountRole.SUPER_ADMIN, AccountRole.PRICING_MANAGER];
const allAdminRoles = [...productManagers, ...pricingManagers, AccountRole.ORDER_MANAGER, AccountRole.SUPPORT, AccountRole.DEVELOPER];
const featureSelect = {
  id: true, code: true, slug: true, name: true, description: true, category: true,
  price: true, currency: true, status: true, version: true, sortOrder: true,
  createdAt: true, updatedAt: true,
  dependencies: { select: { id: true, requiredFeature: { select: { id: true, code: true, name: true } } } }
} satisfies Prisma.FeatureSelect;

adminCatalogRouter.use(requireAdmin);
adminCatalogRouter.use(requireAdminMutation);
adminCatalogRouter.use((_request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  next();
});

function routeParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= max ? normalized : null;
}

function optionalText(value: unknown, max: number): string | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length > max) return null;
  return value.trim();
}

function integer(value: unknown, min = 0, max = 2_000_000_000): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

function invalid(response: Response, message: string) {
  response.status(400).json({ error: { code: "VALIDATION_ERROR", message } });
}

function handleWriteError(error: unknown, response: Response) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      response.status(409).json({ error: { code: "DUPLICATE_VALUE", message: "Mã hoặc slug đã được sử dụng." } });
      return;
    }
    if (error.code === "P2025") {
      response.status(404).json({ error: { code: "NOT_FOUND", message: "Không tìm thấy bản ghi." } });
      return;
    }
    if (error.code === "P2003" || error.code === "P2014" || error.code === "P2034") {
      response.status(409).json({ error: { code: "RELATED_RECORD_CONFLICT", message: "Bản ghi đang được tham chiếu bởi dữ liệu khác." } });
      return;
    }
  }
  console.error("Admin catalog mutation failed:", error);
  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Không thể lưu thay đổi catalog." } });
}

adminCatalogRouter.get("/features", requireAdminRoles(...allAdminRoles), async (_request, response, next) => {
  try {
    const data = await prisma.feature.findMany({
      select: featureSelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
    response.json({ data: data.map(({ dependencies, ...feature }) => ({
      ...feature, dependencies: dependencies.map((entry) => ({ ...entry.requiredFeature, dependencyId: entry.id }))
    })) });
  } catch (error) { next(error); }
});

adminCatalogRouter.post("/features", requireAdminRoles(...productManagers), async (request, response) => {
  const code = text(request.body?.code, 64)?.toUpperCase();
  const slug = text(request.body?.slug, 96)?.toLowerCase();
  const name = text(request.body?.name, 120);
  const category = text(request.body?.category, 64);
  const description = optionalText(request.body?.description, 2000);
  const version = request.body?.version === undefined ? "1.0.0" : text(request.body.version, 32);
  const sortOrder = request.body?.sortOrder === undefined ? 0 : integer(request.body.sortOrder);
  if (!code || !/^[A-Z][A-Z0-9_]*$/.test(code) || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    || !name || !category || description === null || !version || sortOrder === null) {
    invalid(response, "Vui lòng kiểm tra mã, slug, tên, danh mục, mô tả, phiên bản và thứ tự.");
    return;
  }
  try {
    const data = await prisma.feature.create({
      data: { code, slug, name, category, description: description ?? "", version, sortOrder, price: 0, status: CatalogStatus.DRAFT },
      select: featureSelect
    });
    response.status(201).json({ data: { ...data, dependencies: [] } });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.patch("/features/:id", requireAdminRoles(...productManagers), async (request, response) => {
  const name = optionalText(request.body?.name, 120);
  const description = optionalText(request.body?.description, 2000);
  const category = optionalText(request.body?.category, 64);
  const version = optionalText(request.body?.version, 32);
  const sortOrder = request.body?.sortOrder === undefined ? undefined : integer(request.body.sortOrder);
  const code = request.body?.code === undefined ? undefined : (text(request.body.code, 64)?.toUpperCase() ?? null);
  const slug = request.body?.slug === undefined ? undefined : (text(request.body.slug, 96)?.toLowerCase() ?? null);
  if (name === null || description === null || category === null || version === null || sortOrder === null
    || code === null || (code !== undefined && !/^[A-Z][A-Z0-9_]*$/.test(code))
    || slug === null || (slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) {
    invalid(response, "Dữ liệu cập nhật không hợp lệ.");
    return;
  }
  const data: Prisma.FeatureUpdateInput = {};
  if (name !== undefined) data.name = name;
  if (description !== undefined) data.description = description;
  if (category !== undefined) data.category = category;
  if (version !== undefined) data.version = version;
  if (sortOrder !== undefined) data.sortOrder = sortOrder;
  if (code !== undefined) data.code = code;
  if (slug !== undefined) data.slug = slug;
  if (Object.keys(data).length === 0) { invalid(response, "Không có trường nào được cập nhật."); return; }
  try {
    const updated = await prisma.feature.update({ where: { id: routeParam(request.params.id) }, data, select: featureSelect });
    response.json({ data: { ...updated, dependencies: updated.dependencies.map((entry) => ({ ...entry.requiredFeature, dependencyId: entry.id })) } });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.patch("/features/:id/price", requireAdminRoles(...pricingManagers), async (request, response) => {
  const price = integer(request.body?.price);
  if (price === null) { invalid(response, "Giá phải là số nguyên không âm."); return; }
  try {
    const updated = await prisma.feature.update({
      where: { id: routeParam(request.params.id) }, data: { price },
      select: { id: true, code: true, name: true, price: true, currency: true, updatedAt: true }
    });
    response.json({ data: updated });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.patch("/features/:id/status", requireAdminRoles(AccountRole.SUPER_ADMIN), async (request, response) => {
  const status = request.body?.status;
  if (!Object.values(CatalogStatus).includes(status)) {
    invalid(response, "Trạng thái phải là DRAFT, PUBLISHED hoặc ARCHIVED.");
    return;
  }
  try {
    if (status !== CatalogStatus.PUBLISHED) {
      const references = await prisma.feature.findUnique({
        where: { id: routeParam(request.params.id) },
        select: {
          requiredBy: { where: { feature: { status: CatalogStatus.PUBLISHED } }, select: { feature: { select: { name: true } } } },
          bundleItems: { where: { bundle: { status: CatalogStatus.PUBLISHED } }, select: { bundle: { select: { name: true } } } }
        }
      });
      if (!references) { response.status(404).json({ error: { code: "NOT_FOUND", message: "Không tìm thấy Feature." } }); return; }
      if (references.requiredBy.length || references.bundleItems.length) {
        response.status(409).json({ error: { code: "PUBLISHED_CATALOG_DEPENDENCY", message: "Feature đang được Feature hoặc Bundle đã công bố sử dụng. Hãy cập nhật các mục phụ thuộc trước." } });
        return;
      }
    }
    const updated = await prisma.feature.update({
      where: { id: routeParam(request.params.id) }, data: { status },
      select: { id: true, code: true, name: true, status: true, updatedAt: true }
    });
    response.json({ data: updated });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.post("/features/:id/dependencies", requireAdminRoles(...productManagers), async (request, response) => {
  const requiredFeatureId = text(request.body?.requiredFeatureId, 64);
  const featureId = routeParam(request.params.id);
  if (!requiredFeatureId || requiredFeatureId === featureId) {
    invalid(response, "Feature phụ thuộc không hợp lệ.");
    return;
  }
  try {
    const created = await prisma.$transaction(async (tx) => {
      const [source, target, edges] = await Promise.all([
        tx.feature.findUnique({ where: { id: featureId }, select: { id: true, status: true } }),
        tx.feature.findUnique({ where: { id: requiredFeatureId }, select: { id: true, status: true } }),
        tx.featureDependency.findMany({ select: { featureId: true, requiredFeatureId: true } })
      ]);
      if (!source || !target) throw Object.assign(new Error("FEATURE_NOT_FOUND"), { code: "FEATURE_NOT_FOUND" });
      if (source.status === CatalogStatus.PUBLISHED && target.status !== CatalogStatus.PUBLISHED) throw Object.assign(new Error("PUBLISHED_FEATURE_REQUIRES_PUBLISHED_DEPENDENCY"), { code: "PUBLISHED_FEATURE_REQUIRES_PUBLISHED_DEPENDENCY" });
      const graph = new Map<string, string[]>();
      for (const edge of edges) graph.set(edge.featureId, [...(graph.get(edge.featureId) ?? []), edge.requiredFeatureId]);
      const pending = [requiredFeatureId];
      const visited = new Set<string>();
      while (pending.length) {
        const current = pending.pop()!;
        if (current === featureId) throw Object.assign(new Error("DEPENDENCY_CYCLE"), { code: "DEPENDENCY_CYCLE" });
        if (visited.has(current)) continue;
        visited.add(current);
        pending.push(...(graph.get(current) ?? []));
      }
      return tx.featureDependency.create({
        data: { featureId, requiredFeatureId },
        select: { id: true, featureId: true, requiredFeatureId: true }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    response.status(201).json({ data: created });
  } catch (error) {
    if (error instanceof Error && error.message === "FEATURE_NOT_FOUND") {
      response.status(404).json({ error: { code: "FEATURE_NOT_FOUND", message: "Không tìm thấy Feature." } });
      return;
    }
    if (error instanceof Error && error.message === "PUBLISHED_FEATURE_REQUIRES_PUBLISHED_DEPENDENCY") {
      response.status(409).json({ error: { code: "PUBLISHED_FEATURE_REQUIRES_PUBLISHED_DEPENDENCY", message: "Feature đã công bố chỉ được phụ thuộc vào Feature cũng đã công bố." } });
      return;
    }
    if (error instanceof Error && error.message === "DEPENDENCY_CYCLE") {
      response.status(409).json({ error: { code: "DEPENDENCY_CYCLE", message: "Quan hệ này tạo vòng lặp phụ thuộc." } });
      return;
    }
    handleWriteError(error, response);
  }
});

adminCatalogRouter.delete("/features/:id/dependencies/:dependencyId", requireAdminRoles(...productManagers), async (request, response) => {
  try {
    const result = await prisma.featureDependency.deleteMany({
      where: { id: routeParam(request.params.dependencyId), featureId: routeParam(request.params.id) }
    });
    if (result.count === 0) {
      response.status(404).json({ error: { code: "NOT_FOUND", message: "Không tìm thấy quan hệ phụ thuộc." } });
      return;
    }
    response.status(204).end();
  } catch (error) { handleWriteError(error, response); }
});


const bundleSelect = {
  id: true, code: true, slug: true, name: true, description: true, price: true,
  currency: true, status: true, sortOrder: true, createdAt: true, updatedAt: true,
  items: { select: { id: true, feature: { select: { id: true, code: true, name: true, price: true, status: true } } } }
} satisfies Prisma.BundleSelect;

adminCatalogRouter.get("/bundles", requireAdminRoles(...allAdminRoles), async (_request, response, next) => {
  try {
    const bundles = await prisma.bundle.findMany({
      select: bundleSelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
    response.json({ data: bundles.map(({ items, ...bundle }) => ({
      ...bundle, features: items.map((entry) => ({ ...entry.feature, bundleItemId: entry.id }))
    })) });
  } catch (error) { next(error); }
});

adminCatalogRouter.post("/bundles", requireAdminRoles(...productManagers), async (request, response) => {
  const code = text(request.body?.code, 64)?.toUpperCase();
  const slug = text(request.body?.slug, 96)?.toLowerCase();
  const name = text(request.body?.name, 120);
  const description = optionalText(request.body?.description, 2000);
  const sortOrder = request.body?.sortOrder === undefined ? 0 : integer(request.body.sortOrder);
  const featureIds = request.body?.featureIds === undefined ? [] : request.body.featureIds;
  if (!code || !/^[A-Z][A-Z0-9_]*$/.test(code) || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    || !name || description === null || sortOrder === null || !Array.isArray(featureIds)
    || featureIds.length > 50 || featureIds.some((id) => typeof id !== "string" || !id.trim())
    || new Set(featureIds).size !== featureIds.length) {
    invalid(response, "Vui lòng kiểm tra mã, slug, tên, mô tả, thứ tự và danh sách Feature.");
    return;
  }
  try {
    const data = await prisma.$transaction(async (tx) => {
      if (featureIds.length) {
        const count = await tx.feature.count({ where: { id: { in: featureIds } } });
        if (count !== featureIds.length) throw new Error("BUNDLE_FEATURE_NOT_FOUND");
      }
      return tx.bundle.create({
        data: {
          code, slug, name, description: description ?? "", sortOrder, price: 0,
          status: CatalogStatus.DRAFT,
          items: { create: featureIds.map((featureId: string) => ({ featureId })) }
        },
        select: bundleSelect
      });
    });
    const { items, ...bundle } = data;
    response.status(201).json({ data: { ...bundle, features: items.map((entry) => ({ ...entry.feature, bundleItemId: entry.id })) } });
  } catch (error) {
    if (error instanceof Error && error.message === "BUNDLE_FEATURE_NOT_FOUND") {
      response.status(400).json({ error: { code: "UNKNOWN_FEATURE", message: "Danh sách có Feature không tồn tại." } });
      return;
    }
    handleWriteError(error, response);
  }
});

adminCatalogRouter.patch("/bundles/:id", requireAdminRoles(...productManagers), async (request, response) => {
  const name = optionalText(request.body?.name, 120);
  const description = optionalText(request.body?.description, 2000);
  const sortOrder = request.body?.sortOrder === undefined ? undefined : integer(request.body.sortOrder);
  const code = request.body?.code === undefined ? undefined : (text(request.body.code, 64)?.toUpperCase() ?? null);
  const slug = request.body?.slug === undefined ? undefined : (text(request.body.slug, 96)?.toLowerCase() ?? null);
  if (name === null || description === null || sortOrder === null || code === null
    || (code !== undefined && !/^[A-Z][A-Z0-9_]*$/.test(code)) || slug === null
    || (slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) {
    invalid(response, "Dữ liệu cập nhật Bundle không hợp lệ.");
    return;
  }
  const data: Prisma.BundleUpdateInput = {};
  if (name !== undefined) data.name = name;
  if (description !== undefined) data.description = description;
  if (sortOrder !== undefined) data.sortOrder = sortOrder;
  if (code !== undefined) data.code = code;
  if (slug !== undefined) data.slug = slug;
  if (!Object.keys(data).length) { invalid(response, "Không có trường nào được cập nhật."); return; }
  try {
    const updated = await prisma.bundle.update({ where: { id: routeParam(request.params.id) }, data, select: bundleSelect });
    const { items, ...bundle } = updated;
    response.json({ data: { ...bundle, features: items.map((entry) => ({ ...entry.feature, bundleItemId: entry.id })) } });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.put("/bundles/:id/items", requireAdminRoles(...productManagers), async (request, response) => {
  const featureIds = request.body?.featureIds;
  if (!Array.isArray(featureIds) || featureIds.length > 50
    || featureIds.some((id) => typeof id !== "string" || !id.trim())
    || new Set(featureIds).size !== featureIds.length) {
    invalid(response, "Danh sách Feature không hợp lệ (tối đa 50 Feature, không trùng).");
    return;
  }
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const [bundle, count] = await Promise.all([
        tx.bundle.findUnique({ where: { id: routeParam(request.params.id) }, select: { id: true, status: true } }),
        tx.feature.count({ where: { id: { in: featureIds } } })
      ]);
      if (!bundle) throw new Error("BUNDLE_NOT_FOUND");
      if (count !== featureIds.length) throw new Error("BUNDLE_FEATURE_NOT_FOUND");
      if (bundle.status === CatalogStatus.PUBLISHED && featureIds.length === 0) throw new Error("PUBLISHED_BUNDLE_CANNOT_BE_EMPTY");
      if (bundle.status === CatalogStatus.PUBLISHED && featureIds.length) {
        const publishedCount = await tx.feature.count({ where: { id: { in: featureIds }, status: CatalogStatus.PUBLISHED } });
        if (publishedCount !== featureIds.length) throw new Error("PUBLISHED_BUNDLE_REQUIRES_PUBLISHED_FEATURES");
      }
      await tx.bundleItem.deleteMany({ where: { bundleId: bundle.id } });
      if (featureIds.length) await tx.bundleItem.createMany({
        data: featureIds.map((featureId: string) => ({ bundleId: bundle.id, featureId }))
      });
      return tx.bundle.findUniqueOrThrow({ where: { id: bundle.id }, select: bundleSelect });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    const { items, ...bundle } = updated;
    response.json({ data: { ...bundle, features: items.map((entry) => ({ ...entry.feature, bundleItemId: entry.id })) } });
  } catch (error) {
    if (error instanceof Error && error.message === "BUNDLE_NOT_FOUND") {
      response.status(404).json({ error: { code: "NOT_FOUND", message: "Không tìm thấy Bundle." } });
      return;
    }
    if (error instanceof Error && error.message === "BUNDLE_FEATURE_NOT_FOUND") {
      response.status(400).json({ error: { code: "UNKNOWN_FEATURE", message: "Danh sách có Feature không tồn tại." } });
      return;
    }
    if (error instanceof Error && error.message === "PUBLISHED_BUNDLE_CANNOT_BE_EMPTY") {
      response.status(409).json({ error: { code: "EMPTY_PUBLISHED_BUNDLE", message: "Bundle đã công bố phải có ít nhất một Feature." } });
      return;
    }
    if (error instanceof Error && error.message === "PUBLISHED_BUNDLE_REQUIRES_PUBLISHED_FEATURES") {
      response.status(409).json({ error: { code: "UNPUBLISHED_BUNDLE_FEATURE", message: "Bundle đã công bố chỉ được chứa Feature đã công bố." } });
      return;
    }
    handleWriteError(error, response);
  }
});

adminCatalogRouter.patch("/bundles/:id/price", requireAdminRoles(...pricingManagers), async (request, response) => {
  const price = integer(request.body?.price);
  if (price === null) { invalid(response, "Giá Bundle phải là số nguyên không âm."); return; }
  try {
    const updated = await prisma.bundle.update({
      where: { id: routeParam(request.params.id) }, data: { price },
      select: { id: true, code: true, name: true, price: true, currency: true, updatedAt: true }
    });
    response.json({ data: updated });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.patch("/bundles/:id/status", requireAdminRoles(AccountRole.SUPER_ADMIN), async (request, response) => {
  const status = request.body?.status;
  if (!Object.values(CatalogStatus).includes(status)) {
    invalid(response, "Trạng thái phải là DRAFT, PUBLISHED hoặc ARCHIVED.");
    return;
  }
  try {
    if (status === CatalogStatus.PUBLISHED) {
      const bundle = await prisma.bundle.findUnique({
        where: { id: routeParam(request.params.id) },
        select: { items: { select: { feature: { select: { status: true } } } } }
      });
      if (!bundle) { response.status(404).json({ error: { code: "NOT_FOUND", message: "Không tìm thấy Bundle." } }); return; }
      if (!bundle.items.length || bundle.items.some((item) => item.feature.status !== CatalogStatus.PUBLISHED)) {
        response.status(409).json({ error: { code: "BUNDLE_NOT_READY", message: "Bundle phải có ít nhất một Feature và tất cả Feature thành phần phải được công bố trước." } });
        return;
      }
    }
    const updated = await prisma.bundle.update({
      where: { id: routeParam(request.params.id) }, data: { status },
      select: { id: true, code: true, name: true, status: true, updatedAt: true }
    });
    response.json({ data: updated });
  } catch (error) { handleWriteError(error, response); }
});


const themeSelect = {
  id: true, code: true, slug: true, name: true, description: true, version: true,
  category: true, projectTypes: true, previewImage: true, manifest: true,
  price: true, currency: true, status: true, sortOrder: true, createdAt: true, updatedAt: true
} satisfies Prisma.ThemeSelect;

adminCatalogRouter.get("/themes", requireAdminRoles(...allAdminRoles), async (_request, response, next) => {
  try {
    const data = await prisma.theme.findMany({
      select: themeSelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
    response.json({ data });
  } catch (error) { next(error); }
});

adminCatalogRouter.post("/themes", requireAdminRoles(...productManagers), async (request, response) => {
  const code = text(request.body?.code, 64)?.toUpperCase();
  const slug = text(request.body?.slug, 96)?.toLowerCase();
  const name = text(request.body?.name, 120);
  const description = optionalText(request.body?.description, 2000);
  const category = text(request.body?.category, 64);
  const version = request.body?.version === undefined ? "1.0.0" : text(request.body.version, 32);
  const sortOrder = request.body?.sortOrder === undefined ? 0 : integer(request.body.sortOrder);
  const projectTypes = request.body?.projectTypes;
  const previewImageInputInvalid = request.body?.previewImage !== undefined && request.body?.previewImage !== null
    && request.body?.previewImage !== "" && typeof request.body.previewImage !== "string";
  const previewImage = request.body?.previewImage === undefined || request.body?.previewImage === null || request.body?.previewImage === "" ? null : optionalText(request.body.previewImage, 2048);
  const manifest = request.body?.manifest === undefined ? {} : request.body.manifest;
  if (!code || !/^[A-Z][A-Z0-9_]*$/.test(code) || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    || !name || !category || description === null || !version || sortOrder === null
    || !Array.isArray(projectTypes) || projectTypes.length === 0 || projectTypes.length > 20
    || projectTypes.some((item) => typeof item !== "string" || !item.trim() || item.trim().length > 64)
    || new Set(projectTypes.map((item: string) => item.trim())).size !== projectTypes.length
    || previewImageInputInvalid || previewImage === undefined
    || typeof manifest !== "object" || manifest === null || Array.isArray(manifest)) {
    invalid(response, "Vui lòng kiểm tra thông tin Theme, loại dự án, ảnh preview và manifest JSON.");
    return;
  }
  if (previewImage && !/^https:\/\//i.test(previewImage)) {
    invalid(response, "Ảnh preview phải sử dụng HTTPS.");
    return;
  }
  const manifestValidation = validateThemeManifest(manifest, projectTypes as string[]);
  if (!manifestValidation.valid) {
    invalid(response, "Theme Package chưa hợp lệ: " + manifestValidation.errors.join(" "));
    return;
  }
  try {
    const data = await prisma.theme.create({
      data: {
        code, slug, name, description: description ?? "", category, version, sortOrder,
        projectTypes: projectTypes.map((item: string) => item.trim()),
        previewImage, manifest: manifest as Prisma.InputJsonValue,
        price: 0, status: CatalogStatus.DRAFT
      },
      select: themeSelect
    });
    response.status(201).json({ data });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.patch("/themes/:id", requireAdminRoles(...productManagers), async (request, response) => {
  const name = optionalText(request.body?.name, 120);
  const description = optionalText(request.body?.description, 2000);
  const category = optionalText(request.body?.category, 64);
  const version = optionalText(request.body?.version, 32);
  const code = request.body?.code === undefined ? undefined : (text(request.body.code, 64)?.toUpperCase() ?? null);
  const slug = request.body?.slug === undefined ? undefined : (text(request.body.slug, 96)?.toLowerCase() ?? null);
  const projectTypes = request.body?.projectTypes;
  const previewImage = request.body?.previewImage;
  const manifest = request.body?.manifest;
  const sortOrder = request.body?.sortOrder === undefined ? undefined : integer(request.body.sortOrder);
  if (name === null || description === null || category === null || version === null || sortOrder === null
    || code === null || code !== undefined && !/^[A-Z][A-Z0-9_]*$/.test(code)
    || slug === null || slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    || projectTypes !== undefined && (!Array.isArray(projectTypes) || projectTypes.length === 0 || projectTypes.length > 20
      || projectTypes.some((item) => typeof item !== "string" || !item.trim() || item.trim().length > 64)
      || new Set(projectTypes.map((item: string) => item.trim())).size !== projectTypes.length)
    || previewImage !== undefined && previewImage !== null && (typeof previewImage !== "string" || previewImage.length > 2048 || !/^https:\/\//i.test(previewImage))
    || manifest !== undefined && (typeof manifest !== "object" || manifest === null || Array.isArray(manifest))) {
    invalid(response, "Dữ liệu cập nhật Theme không hợp lệ.");
    return;
  }
  if (manifest !== undefined || projectTypes !== undefined) {
    const current = await prisma.theme.findUnique({ where: { id: routeParam(request.params.id) }, select: { projectTypes: true, manifest: true } });
    if (!current) { response.status(404).json({ error: { code: "NOT_FOUND", message: "Không tìm thấy Theme." } }); return; }
    const targetProjectTypes = projectTypes === undefined ? current.projectTypes : projectTypes as string[];
    const targetManifest = manifest === undefined ? current.manifest : manifest;
    const validation = validateThemeManifest(targetManifest, targetProjectTypes);
    if (!validation.valid) { invalid(response, "Theme Package chưa hợp lệ: " + validation.errors.join(" ")); return; }
  }
  const data: Prisma.ThemeUpdateInput = {};
  if (name !== undefined) data.name = name;
  if (description !== undefined) data.description = description;
  if (category !== undefined) data.category = category;
  if (version !== undefined) data.version = version;
  if (sortOrder !== undefined) data.sortOrder = sortOrder;
  if (code !== undefined) data.code = code;
  if (slug !== undefined) data.slug = slug;
  if (projectTypes !== undefined) data.projectTypes = projectTypes.map((item: string) => item.trim());
  if (previewImage !== undefined) data.previewImage = previewImage;
  if (manifest !== undefined) data.manifest = manifest as Prisma.InputJsonValue;
  if (!Object.keys(data).length) { invalid(response, "Không có trường nào được cập nhật."); return; }
  try {
    const updated = await prisma.theme.update({ where: { id: routeParam(request.params.id) }, data, select: themeSelect });
    response.json({ data: updated });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.patch("/themes/:id/price", requireAdminRoles(...pricingManagers), async (request, response) => {
  const price = integer(request.body?.price);
  if (price === null) { invalid(response, "Giá Theme phải là số nguyên không âm."); return; }
  try {
    const updated = await prisma.theme.update({
      where: { id: routeParam(request.params.id) }, data: { price },
      select: { id: true, code: true, name: true, price: true, currency: true, updatedAt: true }
    });
    response.json({ data: updated });
  } catch (error) { handleWriteError(error, response); }
});

adminCatalogRouter.patch("/themes/:id/status", requireAdminRoles(AccountRole.SUPER_ADMIN), async (request, response) => {
  const status = request.body?.status;
  if (!Object.values(CatalogStatus).includes(status)) {
    invalid(response, "Trạng thái phải là DRAFT, PUBLISHED hoặc ARCHIVED.");
    return;
  }
  try {
    if (status === CatalogStatus.PUBLISHED) {
      const theme = await prisma.theme.findUnique({ where: { id: routeParam(request.params.id) }, select: { projectTypes: true, manifest: true } });
      if (!theme) { response.status(404).json({ error: { code: "NOT_FOUND", message: "Không tìm thấy Theme." } }); return; }
      const validation = validateThemeManifest(theme.manifest, theme.projectTypes);
      if (!validation.valid) {
        response.status(409).json({ error: { code: "THEME_NOT_READY", message: "Theme Package chưa đủ điều kiện công bố: " + validation.errors.join(" ") } });
        return;
      }
    }
    const updated = await prisma.theme.update({
      where: { id: routeParam(request.params.id) }, data: { status },
      select: { id: true, code: true, name: true, status: true, updatedAt: true }
    });
    response.json({ data: updated });
  } catch (error) { handleWriteError(error, response); }
});
