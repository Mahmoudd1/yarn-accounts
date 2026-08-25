export interface Payment {
  id?: number;
  supplierId: number;
  supplierName?: string;
  amount: number;
  paymentDate: string;
  method?: string;
  notes?: string;
}

export interface PaymentRequest {
  supplierId: number;
  amount: number;
  paymentDate: string;
  method?: string;
  notes?: string;
}
