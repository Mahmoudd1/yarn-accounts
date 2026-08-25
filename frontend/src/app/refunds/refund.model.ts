export interface Refund {
  id?: number;
  supplierId: number;
  supplierName?: string;
  amount: number;
  refundDate: string;
  reason?: string;
  notes?: string;
}

export interface RefundRequest {
  supplierId: number;
  amount: number;
  refundDate: string;
  reason?: string;
  notes?: string;
}
