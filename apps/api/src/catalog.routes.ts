import { Router } from "express";
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
export const catalogRouter = Router();

const featureFields = {
  id: true, code: true, slug: true, name: true, description: true,
  category: true, price: true, currency: true, version: true, sortOrder: true
} satisfies Prisma.FeatureSelect;

catalogRouter.get("/", async (request, response, next) => {
  try {
    const projectType = typeof request.query.projectType === "string" ? request.query.projectType.trim() : undefined;
    const [features, bundles, themes] = await Promise.all([
      prisma.feature.findMany({
        where: { status: "PUBLISHED" },
        select: { ...featureFields, dependencies: { select: { requiredFeature: { select: { id: true, code: true, name: true } } } } },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
      }),
      prisma.bundle.findMany({
        where: { status: "PUBLISHED" },
        select: {
          id: true, code: true, slug: true, name: true, description: true, price: true, currency: true, sortOrder: true,
          items: { select: { feature: { select: { id: true, code: true, name: true } } } }
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
      }),
      prisma.theme.findMany({
        where: { status: "PUBLISHED", ...(projectType ? { projectTypes: { has: projectType } } : {}) },
        select: {
          id: true, code: true, slug: true, name: true, description: true, version: true,
          category: true, projectTypes: true, previewImage: true, manifest: true,
          price: true, currency: true, sortOrder: true
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
      })
    ]);
    response.json({
      data: {
        features: features.map(({ dependencies, ...feature }) => ({
          ...feature, dependencies: dependencies.map((entry) => entry.requiredFeature)
        })),
        bundles: bundles.map(({ items, ...bundle }) => ({
          ...bundle, features: items.map((entry) => entry.feature)
        })),
        themes
      },
      meta: { count: { features: features.length, bundles: bundles.length, themes: themes.length } }
    });
  } catch (error) { next(error); }
});

catalogRouter.get("/features", async (_request, response, next) => {
  try {
    const data = await prisma.feature.findMany({
      where: { status: "PUBLISHED" },
      select: { ...featureFields, dependencies: { select: { requiredFeature: { select: { id: true, code: true, name: true } } } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
    response.json({ data: data.map(({ dependencies, ...feature }) => ({
      ...feature, dependencies: dependencies.map((entry) => entry.requiredFeature)
    })) });
  } catch (error) { next(error); }
});

catalogRouter.get("/bundles", async (_request, response, next) => {
  try {
    const data = await prisma.bundle.findMany({
      where: { status: "PUBLISHED" },
      include: { items: { include: { feature: { select: { id: true, code: true, name: true } } } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
    response.json({ data: data.map(({ items, ...bundle }) => ({
      ...bundle, features: items.map((entry) => entry.feature)
    })) });
  } catch (error) { next(error); }
});

catalogRouter.get("/themes", async (request, response, next) => {
  try {
    const projectType = typeof request.query.projectType === "string" ? request.query.projectType.trim() : undefined;
    const data = await prisma.theme.findMany({
      where: { status: "PUBLISHED", ...(projectType ? { projectTypes: { has: projectType } } : {}) },
      select: {
        id: true, code: true, slug: true, name: true, description: true, version: true,
        category: true, projectTypes: true, previewImage: true, manifest: true, price: true, currency: true
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
    response.json({ data });
  } catch (error) { next(error); }
});
