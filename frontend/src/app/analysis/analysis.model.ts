export interface SupplierPriceStats {
  supplierId: number;
  supplierName: string;
  purchaseCount: number;
  totalQuantity: number;
  totalCost: number;
  minUnitPrice: number | null;
  maxUnitPrice: number | null;
  /** Quantity-weighted average unit price, excluding transport. */
  avgUnitPrice: number | null;
  /** Total spend divided by total quantity: what a unit really costs. */
  effectiveUnitCost: number | null;
  lastUnitPrice: number | null;
  lastPurchaseDate: string | null;
}

export interface YarnTypeAnalysis {
  yarnTypeId: number;
  yarnTypeName: string;
  defaultUnit?: string;
  purchaseCount: number;
  supplierCount: number;
  totalQuantity: number;
  totalCost: number;
  minUnitPrice: number | null;
  maxUnitPrice: number | null;
  avgUnitPrice: number | null;
  effectiveUnitCost: number | null;
  lastPurchaseDate: string | null;
  /** Cheapest supplier by effectiveUnitCost; null when never bought. */
  bestSupplier: SupplierPriceStats | null;
}
