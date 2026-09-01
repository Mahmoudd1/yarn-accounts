import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./auth/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    pathMatch: 'full',
    loadComponent: () => import('./quick-add/quick-add-purchase').then((m) => m.QuickAddPurchase),
  },
  {
    path: 'suppliers',
    canActivate: [authGuard],
    loadComponent: () => import('./suppliers/supplier-list/supplier-list').then((m) => m.SupplierList),
  },
  {
    path: 'suppliers/new',
    canActivate: [authGuard],
    loadComponent: () => import('./suppliers/supplier-form/supplier-form').then((m) => m.SupplierForm),
  },
  {
    path: 'suppliers/:id/edit',
    canActivate: [authGuard],
    loadComponent: () => import('./suppliers/supplier-form/supplier-form').then((m) => m.SupplierForm),
  },
  {
    path: 'suppliers/:id/purchases',
    canActivate: [authGuard],
    data: { scope: 'supplier' },
    loadComponent: () => import('./purchases/purchase-list/purchase-list').then((m) => m.PurchaseList),
  },
  {
    path: 'suppliers/:id/payments',
    canActivate: [authGuard],
    data: { scope: 'supplier' },
    loadComponent: () => import('./payments/payment-list/payment-list').then((m) => m.PaymentList),
  },
  {
    path: 'suppliers/:id/refunds',
    canActivate: [authGuard],
    data: { scope: 'supplier' },
    loadComponent: () => import('./refunds/refund-list/refund-list').then((m) => m.RefundList),
  },
  {
    path: 'suppliers/:id/history',
    canActivate: [authGuard],
    loadComponent: () => import('./supplier-history/supplier-history').then((m) => m.SupplierHistory),
  },
  {
    path: 'yarn-types',
    canActivate: [authGuard],
    loadComponent: () => import('./yarn-types/yarn-type-list/yarn-type-list').then((m) => m.YarnTypeList),
  },
  {
    path: 'yarn-types/new',
    canActivate: [authGuard],
    loadComponent: () => import('./yarn-types/yarn-type-form/yarn-type-form').then((m) => m.YarnTypeForm),
  },
  {
    path: 'yarn-types/:id/edit',
    canActivate: [authGuard],
    loadComponent: () => import('./yarn-types/yarn-type-form/yarn-type-form').then((m) => m.YarnTypeForm),
  },
  {
    path: 'yarn-types/:id/purchases',
    canActivate: [authGuard],
    data: { scope: 'yarnType' },
    loadComponent: () => import('./purchases/purchase-list/purchase-list').then((m) => m.PurchaseList),
  },
  {
    path: 'purchases',
    canActivate: [authGuard],
    data: { scope: 'all' },
    loadComponent: () => import('./purchases/purchase-list/purchase-list').then((m) => m.PurchaseList),
  },
  {
    path: 'purchases/new',
    canActivate: [authGuard],
    loadComponent: () => import('./purchases/purchase-form/purchase-form').then((m) => m.PurchaseForm),
  },
  {
    path: 'purchases/:id/edit',
    canActivate: [authGuard],
    loadComponent: () => import('./purchases/purchase-form/purchase-form').then((m) => m.PurchaseForm),
  },
  {
    path: 'payments',
    canActivate: [authGuard],
    data: { scope: 'all' },
    loadComponent: () => import('./payments/payment-list/payment-list').then((m) => m.PaymentList),
  },
  {
    path: 'payments/new',
    canActivate: [authGuard],
    loadComponent: () => import('./payments/payment-form/payment-form').then((m) => m.PaymentForm),
  },
  {
    path: 'payments/:id/edit',
    canActivate: [authGuard],
    loadComponent: () => import('./payments/payment-form/payment-form').then((m) => m.PaymentForm),
  },
  {
    path: 'analysis',
    canActivate: [authGuard],
    loadComponent: () => import('./analysis/analysis-page').then((m) => m.AnalysisPage),
  },
  {
    path: 'analysis/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./analysis/analysis-page').then((m) => m.AnalysisPage),
  },
  {
    path: 'refunds',
    canActivate: [authGuard],
    data: { scope: 'all' },
    loadComponent: () => import('./refunds/refund-list/refund-list').then((m) => m.RefundList),
  },
  {
    path: 'refunds/new',
    canActivate: [authGuard],
    loadComponent: () => import('./refunds/refund-form/refund-form').then((m) => m.RefundForm),
  },
  {
    path: 'refunds/:id/edit',
    canActivate: [authGuard],
    loadComponent: () => import('./refunds/refund-form/refund-form').then((m) => m.RefundForm),
  },
];
