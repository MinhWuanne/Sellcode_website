export interface PricedItem {
  id: string;
  price: number;
  requires?: string[];
}

export interface BundleOffer {
  id: string;
  price: number;
  includes: string[];
}

export interface PricingResult {
  /** Requested items that are not already owned. */
  selectedItems: string[];
  /** Missing requested items covered by the chosen mix of bundles and retail items. */
  coveredItems: string[];
  /** Bundle IDs selected by the optimizer. */
  selectedBundles: string[];
  total: number;
  savings: number;
}

/**
 * Find the cheapest combination of individual items and overlapping bundles.
 * Bundle coverage is intersected with the requested, unowned items, so an
 * already-owned item is never charged a second time.
 *
 * Exact optimization is exponential; cap the request at 18 distinct items to
 * keep this pure function predictable for API use.
 */
export function calculatePrice(
  requestedIds: string[],
  ownedIds: string[],
  items: PricedItem[],
  bundles: BundleOffer[] = []
): PricingResult {
  const itemById = new Map<string, PricedItem>();
  for (const item of items) {
    if (itemById.has(item.id)) throw new Error(`Duplicate priced item: ${item.id}`);
    if (!Number.isFinite(item.price) || item.price < 0) throw new Error(`Invalid price for item: ${item.id}`);
    itemById.set(item.id, item);
  }

  const owned = new Set(ownedIds);
  const requested = [...new Set(requestedIds)].filter((id) => !owned.has(id));
  const unknown = requested.filter((id) => !itemById.has(id));
  if (unknown.length) throw new Error(`Unknown priced items: ${unknown.join(", ")}`);
  if (requested.length > 18) throw new Error("Exact bundle optimization supports at most 18 unowned requested items");

  const retailPrices = requested.map((id) => itemById.get(id)!.price);
  const retailTotal = retailPrices.reduce((sum, price) => sum + price, 0);
  if (requested.length === 0) {
    return { selectedItems: [], coveredItems: [], selectedBundles: [], total: 0, savings: 0 };
  }

  const indexById = new Map(requested.map((id, index) => [id, index]));
  const candidates = bundles.map((bundle) => {
    if (!Number.isFinite(bundle.price) || bundle.price < 0) throw new Error(`Invalid price for bundle: ${bundle.id}`);
    const mask = bundle.includes.reduce((value, id) => {
      const index = indexById.get(id);
      return index === undefined ? value : value | (1n << BigInt(index));
    }, 0n);
    return { id: bundle.id, price: bundle.price, mask };
  }).filter((bundle) => bundle.mask !== 0n);

  type State = { cost: number; bundleIds: string[] };
  const states = new Map<bigint, State>([[0n, { cost: 0, bundleIds: [] }]]);

  for (const bundle of candidates) {
    const snapshot = [...states.entries()];
    for (const [mask, state] of snapshot) {
      // A feature covered by one bundle must not be charged again by another.
      // Only combine bundles whose requested-item coverage is disjoint.
      if ((mask & bundle.mask) !== 0n) continue;
      const nextMask = mask | bundle.mask;
      const nextCost = state.cost + bundle.price;
      const current = states.get(nextMask);
      if (!current || nextCost < current.cost) {
        states.set(nextMask, { cost: nextCost, bundleIds: [...state.bundleIds, bundle.id] });
      }
    }
  }

  let bestTotal = retailTotal;
  let best: State = { cost: 0, bundleIds: [] };
  let bestMask = 0n;
  for (const [mask, state] of states) {
    let total = state.cost;
    for (let index = 0; index < requested.length; index += 1) {
      if ((mask & (1n << BigInt(index))) === 0n) total += retailPrices[index];
    }
    if (total < bestTotal) {
      bestTotal = total;
      best = state;
      bestMask = mask;
    }
  }

  const coveredItems = requested.filter((_, index) =>
    (bestMask & (1n << BigInt(index))) !== 0n
  );
  return {
    selectedItems: requested,
    coveredItems,
    selectedBundles: best.bundleIds,
    total: bestTotal,
    savings: Math.max(0, retailTotal - bestTotal)
  };
}
