export type FeatureStatus = "off" | "selected" | "required";
export type FeatureOwnershipStatus = "not-owned" | "owned" | "included";
export interface FeatureSummary { id: string; name: string; status: FeatureStatus; ownership: FeatureOwnershipStatus; requiredBy: string[]; }
export interface PriceLine { itemId: string; unitPrice: number; quantity: number; discount: number; total: number; }
