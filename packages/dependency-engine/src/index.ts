export interface FeatureDefinition {
  id: string;
  requires?: string[];
}

export interface ResolvedFeature {
  id: string;
  status: "selected" | "required";
  /** Direct dependants that require this feature. */
  requiredBy: string[];
}

export interface DependencyResolution {
  features: ResolvedFeature[];
  errors: string[];
}

/**
 * Resolve mandatory AND-dependencies for a set of directly selected features.
 * The returned list is deterministic and contains each feature exactly once.
 * A required feature remains required until every selected root is removed.
 */
export function resolveDependencies(
  catalog: FeatureDefinition[],
  selectedIds: string[]
): DependencyResolution {
  const errors: string[] = [];
  const byId = new Map<string, FeatureDefinition>();

  for (const feature of catalog) {
    if (!feature.id?.trim()) {
      errors.push("Feature id must not be empty");
      continue;
    }
    if (byId.has(feature.id)) {
      errors.push(`Duplicate feature id: ${feature.id}`);
      continue;
    }
    byId.set(feature.id, feature);
  }

  const selected = new Set(selectedIds);
  for (const id of selected) {
    if (!byId.has(id)) errors.push(`Unknown selected feature: ${id}`);
  }

  const requiredBy = new Map<string, Set<string>>();
  const visiting: string[] = [];
  const visited = new Set<string>();

  function visit(id: string, dependant?: string): void {
    const feature = byId.get(id);
    if (!feature) {
      if (dependant) errors.push(`Feature "${dependant}" requires unknown feature "${id}"`);
      return;
    }

    if (dependant) {
      const dependants = requiredBy.get(id) ?? new Set<string>();
      dependants.add(dependant);
      requiredBy.set(id, dependants);
    }

    const cycleStart = visiting.indexOf(id);
    if (cycleStart >= 0) {
      const cycle = [...visiting.slice(cycleStart), id].join(" -> ");
      errors.push(`Dependency cycle detected: ${cycle}`);
      return;
    }
    if (visited.has(id)) return;

    visiting.push(id);
    for (const dependencyId of feature.requires ?? []) visit(dependencyId, id);
    visiting.pop();
    visited.add(id);
  }

  for (const id of selected) {
    if (byId.has(id)) visit(id);
  }

  const resolvedIds = new Set<string>([...selected].filter((id) => byId.has(id)));
  for (const id of requiredBy.keys()) resolvedIds.add(id);

  const features = [...resolvedIds]
    .sort((a, b) => a.localeCompare(b))
    .map((id) => ({
      id,
      status: selected.has(id) ? "selected" as const : "required" as const,
      requiredBy: [...(requiredBy.get(id) ?? [])].sort((a, b) => a.localeCompare(b))
    }));

  return { features, errors: [...new Set(errors)] };
}

/** Return the dependency closure, throwing when the registry is invalid. */
export function getDependencyClosure(catalog: FeatureDefinition[], selectedIds: string[]): string[] {
  const result = resolveDependencies(catalog, selectedIds);
  if (result.errors.length) throw new Error(result.errors.join("; "));
  return result.features.map((feature) => feature.id);
}
