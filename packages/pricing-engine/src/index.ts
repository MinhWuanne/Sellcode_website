export interface PricedItem { id: string; price: number; requires?: string[]; }
export interface BundleOffer { id: string; price: number; includes: string[]; }
export interface PricingResult { selectedItems: string[]; coveredItems: string[]; total: number; savings: number; }

/** Baseline: compare retail total with any single bundle covering all missing requested items. */
export function calculatePrice(requestedIds: string[], ownedIds: string[], items: PricedItem[], bundles: BundleOffer[] = []): PricingResult {
  const owned = new Set(ownedIds);
  const requested = [...new Set(requestedIds)].filter((id) => !owned.has(id));
  const itemById = new Map(items.map((item) => [item.id, item]));
  const missing = requested.filter((id) => !itemById.has(id));
  if (missing.length) throw new Error(`Unknown priced items: ${missing.join(", ")}`);
  const retailTotal = requested.reduce((sum, id) => sum + itemById.get(id)!.price, 0);
  let bestTotal = retailTotal;
  let bestCovered = [...requested];
  for (const bundle of bundles) {
    const coverage = new Set(bundle.includes.filter((id) => requested.includes(id)));
    if (coverage.size === requested.length && requested.length > 0 && bundle.price < bestTotal) {
      bestTotal = bundle.price; bestCovered = [...coverage];
    }
  }
  return { selectedItems: requested, coveredItems: bestCovered, total: bestTotal, savings: Math.max(0, retailTotal - bestTotal) };
}
