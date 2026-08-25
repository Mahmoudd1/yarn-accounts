import { SupplierBalance } from '../suppliers/supplier.model';

export interface YarnPurchase {
  id?: number;
  supplierId: number;
  supplierName?: string;
  yarnTypeId: number;
  yarnTypeName?: string;
  colorOrLot?: string;
  quantity: number;
  unitPrice: number;
  transportFee: number;
  /** Server-computed: (quantity * unitPrice) + transportFee. Read-only. */
  totalCost?: number;
  purchaseDate: string;
  notes?: string;
}

export interface YarnPurchaseRequest {
  supplierId: number;
  yarnTypeId: number;
  colorOrLot?: string;
  quantity: number;
  unitPrice: number;
  transportFee: number;
  purchaseDate: string;
  notes?: string;
}

export interface QuickPurchaseRequest {
  supplierName: string;
  yarnTypeName: string;
  purchaseDate: string;
  quantity: number;
  unitPrice: number;
  transportFee: number;
  amountPaid: number;
}

export interface QuickPurchaseResponse {
  purchase: YarnPurchase;
  supplierCreated: boolean;
  yarnTypeCreated: boolean;
  paymentCreated: boolean;
  balance: SupplierBalance;
}
