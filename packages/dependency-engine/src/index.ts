export interface FeatureDefinition { id: string; requires?: string[]; }
export interface ResolvedFeature { id: string; status: "selected" | "required"; requiredBy: string[]; }
export interface DependencyResolution { features: ResolvedFeature[]; errors: string[]; }

/** Resolves mandatory AND-dependencies and reports unknown references/cycles. */
export function resolveDependencies(catalog: FeatureDefinition[], selectedIds: string[]): DependencyResolution {
  const byId = new Map(catalog.map((feature) => [feature.id, feature]));
  const requiredBy = new Map<string, Set<string>>();
  const selected = new Set(selectedIds);
  const errors: string[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  for (const id of selected) if (!byId.has(id)) errors.push(`Unknown selected feature: ${id}`);

  function visit(id: string, parent?: string): void {
    const feature = byId.get(id);
    if (!feature) { if (parent) errors.push(`Feature "${parent}" requires unknown feature "${id}"`); return; }
    if (parent) {
      const owners = requiredBy.get(id) ?? new Set<string>();
      owners.add(parent); requiredBy.set(id, owners);
    }
    if (visiting.has(id)) { errors.push(`Dependency cycle detected at "${id}"`); return; }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependencyId of feature.requires ?? []) visit(dependencyId, id);
    visiting.delete(id); visited.add(id);
  }
  for (const id of selected) if (byId.has(id)) visit(id);
  const ids = new Set<string>([...selected].filter((id) => byId.has(id)));
  for (const id of requiredBy.keys()) ids.add(id);
  return {
    features: [...ids].map((id) => ({ id, status: selected.has(id) ? "selected" : "required", requiredBy: [...(requiredBy.get(id) ?? [])] })),
    errors: [...new Set(errors)]
  };
}
