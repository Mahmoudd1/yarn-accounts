export interface Supplier {
  id?: number;
  name: string;
  phone?: string;
  address?: string;
  notes?: string;
}

/** Always computed server-side from purchases and payments; never stored. */
export interface SupplierBalance {
  supplierId: number;
  supplierName: string;
  totalPurchases: number;
  totalPaid: number;
  totalRefunded: number;
  /** Positive: we owe the supplier. Negative: we are in credit. */
  balance: number;
}

export type HistoryEntryType = 'PURCHASE' | 'PAYMENT' | 'REFUND';
export type HistoryDirection = 'DEBIT' | 'CREDIT';

/** One normalised line of a supplier's ledger, as returned by /history. */
export interface SupplierHistoryEntry {
  id: number;
  date: string;
  type: HistoryEntryType;
  description?: string;
  amount: number;
  direction: HistoryDirection;
  runningBalance: number;
}

/** Total bought from one supplier, per yarn type. Quantities are never summed
 *  across types: each type carries its own unit. */
export interface SupplierYarnTypeTotal {
  yarnTypeId: number;
  yarnTypeName: string;
  defaultUnit?: string;
  totalQuantity: number;
  totalCost: number;
  purchaseCount: number;
}
