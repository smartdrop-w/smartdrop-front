import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { LanguageService } from '../shared/language/language.service';
import { AuthService } from '../iam/infrastructure/services/auth.service';

interface Transaction {
  transactionId?: number;
  name: string;
  date: string;
  amount: number;
}

interface PaymentMethod {
  paymentMethodId?: number;
  type: 'visa' | 'paypal' | 'bank';
  label: string;
  sub: string;
  primary: boolean;
}

@Component({
  selector: 'app-billing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './billing.component.html',
  styleUrls: ['./billing.component.scss'],
})
export class BillingComponent implements OnInit {
  Math = Math;
  private readonly storageKey: string;

  settings = { autoPay: true, emailNotif: true, smsAlerts: false, cycle: 'Monthly' };
  walletBalance = 0;
  walletAmount = 25;
  showMethodForm = false;
  showAllTransactions = false;
  message = '';

  transactions: Transaction[] = [];
  paymentMethods: PaymentMethod[] = [];
  methodForm: PaymentMethod = this.emptyMethod();
  plans: any[] = [];
  subscriptions: any[] = [];
  invoices: any[] = [];

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {
    this.storageKey = this.authService.getStorageKey('billing-settings');
  }

  ngOnInit() {
    this.loadSettings();
    this.loadBillingData();
  }

  get currentBalance() {
    return Math.abs(this.transactions.filter((tx) => tx.amount < 0).reduce((sum, tx) => sum + tx.amount, 0));
  }

  get monthlyAverage() {
    const payments = this.transactions.filter((tx) => tx.amount < 0);
    return payments.length ? Math.abs(payments.reduce((sum, tx) => sum + tx.amount, 0) / payments.length) : 0;
  }

  get visibleTransactions() {
    return this.showAllTransactions ? this.transactions : this.transactions.slice(0, 4);
  }

  get namePlaceholder() {
    switch (this.methodForm.type) {
      case 'paypal': return 'email@paypal.com';
      case 'bank': return 'IBAN / Account Number';
      case 'visa': default: return '0000 0000 0000 0000';
    }
  }

  get detailPlaceholder() {
    switch (this.methodForm.type) {
      case 'paypal': return 'PayPal Account';
      case 'bank': return 'Bank Name';
      case 'visa': default: return 'MM/YY';
    }
  }

  onTypeChange() {
    this.methodForm.label = '';
    this.methodForm.sub = '';
  }

  onLabelInput(event: any) {
    if (this.methodForm.type === 'visa') {
      let val = event.target.value.replace(/\D/g, '').substring(0, 16);
      val = val.replace(/(\d{4})(?=\d)/g, '$1 ');
      event.target.value = val;
      this.methodForm.label = val;
    }
  }

  onSubInput(event: any) {
    if (this.methodForm.type === 'visa') {
      let val = event.target.value.replace(/\D/g, '').substring(0, 4);
      if (val.length > 2) {
        val = val.substring(0, 2) + '/' + val.substring(2, 4);
      }
      event.target.value = val;
      this.methodForm.sub = val;
    }
  }

  addMethod() {
    if (!this.methodForm.label || !this.methodForm.sub) {
      this.message = 'Payment method name and detail are required.';
      return;
    }

    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    const payload = {
      userId,
      type: this.methodForm.type,
      label: this.methodForm.label,
      sub: this.methodForm.sub,
      primary: this.methodForm.primary
    };

    this.http.post<any>(`${this.authService.apiUrl}/api/v1/finance/payment-methods`, payload).subscribe({
      next: (res) => {
        if (res.primary) {
          this.paymentMethods.forEach((method) => method.primary = false);
        }
        this.paymentMethods.unshift({
          paymentMethodId: res.paymentMethodId,
          type: res.type as 'visa' | 'paypal' | 'bank',
          label: res.label,
          sub: res.sub,
          primary: res.primary
        });
        this.methodForm = this.emptyMethod();
        this.showMethodForm = false;
        this.message = 'Payment method added.';
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = 'Could not add payment method. Please try again.';
        this.cdr.detectChanges();
      }
    });
  }

  setPrimary(index: number) {
    const method = this.paymentMethods[index];
    if (!method) return;
    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    if (method.paymentMethodId) {
      this.http.put<any>(`${this.authService.apiUrl}/api/v1/finance/payment-methods/${method.paymentMethodId}/primary/user/${userId}`, {}).subscribe({
        next: () => {
          this.paymentMethods.forEach((m, i) => m.primary = i === index);
          this.message = 'Primary payment method updated.';
          this.cdr.detectChanges();
        },
        error: () => {
          this.message = 'Could not update primary payment method.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.paymentMethods.forEach((m, i) => m.primary = i === index);
      this.message = 'Primary payment method updated.';
    }
  }

  removeMethod(index: number) {
    const method = this.paymentMethods[index];
    if (!method) return;
    if (method.paymentMethodId) {
      this.http.delete(`${this.authService.apiUrl}/api/v1/finance/payment-methods/${method.paymentMethodId}`).subscribe({
        next: () => {
          this.paymentMethods.splice(index, 1);
          if (method.primary && this.paymentMethods.length) {
            this.setPrimary(0);
          }
          this.message = 'Payment method removed.';
          this.cdr.detectChanges();
        },
        error: () => {
          this.message = 'Could not remove payment method.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.paymentMethods.splice(index, 1);
      if (method.primary && this.paymentMethods.length) this.paymentMethods[0].primary = true;
      this.message = 'Payment method removed.';
    }
  }

  saveSettings() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.settings));
    this.message = 'Billing settings saved.';
  }

  addFunds() {
    const amount = Number(this.walletAmount);
    if (amount <= 0) return;

    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    this.http.post<any>(`${this.authService.apiUrl}/api/v1/finance/wallet/user/${userId}/add-funds`, {
      amount,
      transactionName: 'Wallet Funds Added'
    }).subscribe({
      next: (res) => {
        this.walletBalance = res.balance;
        this.loadTransactions(userId);
        this.message = `$${amount.toFixed(2)} added to wallet.`;
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = 'Could not add funds. Please try again.';
        this.cdr.detectChanges();
      }
    });
  }

  withdraw() {
    const amount = Number(this.walletAmount);
    if (amount <= 0 || amount > this.walletBalance) {
      this.message = 'Enter an amount available in the wallet.';
      return;
    }

    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    this.http.post<any>(`${this.authService.apiUrl}/api/v1/finance/wallet/user/${userId}/withdraw`, {
      amount,
      transactionName: 'Wallet Withdrawal'
    }).subscribe({
      next: (res) => {
        this.walletBalance = res.balance;
        this.loadTransactions(userId);
        this.message = `$${amount.toFixed(2)} withdrawn from wallet.`;
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = 'Could not withdraw funds. Please try again.';
        this.cdr.detectChanges();
      }
    });
  }

  private emptyMethod(): PaymentMethod {
    return { type: 'visa', label: '', sub: '', primary: false };
  }

  private loadSettings() {
    this.settings = this.authService.readStorageJson(this.storageKey, this.settings);
  }

  private loadBillingData() {
    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    // Load Wallet
    this.http.get<any>(`${this.authService.apiUrl}/api/v1/finance/wallet/user/${userId}`).subscribe({
      next: (res) => {
        this.walletBalance = res.balance;
        this.loadTransactions(userId);
        this.cdr.detectChanges();
      },
      error: () => {
        this.walletBalance = 0;
        this.cdr.detectChanges();
      }
    });

    // Load Payment Methods
    this.http.get<any[]>(`${this.authService.apiUrl}/api/v1/finance/payment-methods/user/${userId}`).subscribe({
      next: (data) => {
        this.paymentMethods = (data || []).map(item => ({
          paymentMethodId: item.paymentMethodId,
          type: item.type as 'visa' | 'paypal' | 'bank',
          label: item.label,
          sub: item.sub,
          primary: item.primary
        }));
        this.cdr.detectChanges();
      },
      error: () => {
        this.paymentMethods = [];
        this.cdr.detectChanges();
      }
    });

    this.loadPlansAndSubscriptions(userId);
  }

  loadPlansAndSubscriptions(userId: number) {
    this.http.get<any[]>(`${this.authService.apiUrl}/api/v1/finance/subscriptions/plans`).subscribe({
      next: (plans) => {
        this.plans = plans || [];
        this.cdr.detectChanges();
      },
      error: () => { this.plans = []; }
    });

    this.http.get<any[]>(`${this.authService.apiUrl}/api/v1/finance/subscriptions/user/${userId}`).subscribe({
      next: (subs) => {
        this.subscriptions = subs || [];
        const activeSub = this.subscriptions[0];
        if (activeSub?.subscriptionId) {
          this.loadInvoices(activeSub.subscriptionId);
        }
        this.cdr.detectChanges();
      },
      error: () => { this.subscriptions = []; }
    });
  }

  subscribeToPlan(plan: any) {
    const userId = this.authService.getCurrentUser().id || 1;
    this.http.post<any>(`${this.authService.apiUrl}/api/v1/finance/subscriptions`, {
      userId,
      planId: plan.planId,
      autoRenew: true
    }).subscribe({
      next: (sub) => {
        this.message = this.language.text(`Subscribed to ${plan.name}.`, `Suscripción activada al plan ${plan.name}.`);
        this.loadPlansAndSubscriptions(userId);
        if (sub?.subscriptionId) this.loadInvoices(sub.subscriptionId);
      },
      error: () => {
        this.message = 'Could not create subscription.';
        this.cdr.detectChanges();
      }
    });
  }

  toggleAutoRenew(sub: any) {
    this.http.put<any>(`${this.authService.apiUrl}/api/v1/finance/subscriptions/${sub.subscriptionId}/auto-renew`, {
      autoRenew: !sub.autoRenew
    }).subscribe({
      next: (updated) => {
        sub.autoRenew = updated.autoRenew;
        this.message = this.language.text('Auto-renewal updated.', 'Auto-renovación actualizada.');
        this.cdr.detectChanges();
      },
      error: () => { this.message = 'Could not toggle auto-renew.'; }
    });
  }

  paySubscription(sub: any) {
    const amount = Number(sub.plan?.price || 29.9);
    const method = this.paymentMethods.find((m) => m.primary)?.type || 'paypal';
    this.http.post<any>(`${this.authService.apiUrl}/api/v1/finance/payments/charge`, {
      subscriptionId: sub.subscriptionId,
      amount,
      currency: 'USD',
      method
    }).subscribe({
      next: () => {
        this.message = this.language.text(`Payment of $${amount.toFixed(2)} processed.`, `Pago de $${amount.toFixed(2)} procesado.`);
        this.loadInvoices(sub.subscriptionId);
      },
      error: () => { this.message = 'Payment failed.'; }
    });
  }

  private loadInvoices(subscriptionId: number) {
    this.http.get<any[]>(`${this.authService.apiUrl}/api/v1/finance/payments/subscription/${subscriptionId}/invoices`).subscribe({
      next: (invs) => {
        this.invoices = invs || [];
        this.cdr.detectChanges();
      },
      error: () => { this.invoices = []; }
    });
  }

  private loadTransactions(userId: number) {
    this.http.get<any[]>(`${this.authService.apiUrl}/api/v1/finance/wallet/user/${userId}/transactions`).subscribe({
      next: (data) => {
        this.transactions = (data || []).map(tx => ({
          transactionId: tx.transactionId,
          name: tx.name,
          amount: tx.amount,
          date: this.formatDate(tx.transactionDate)
        }));
        this.cdr.detectChanges();
      },
      error: () => {
        this.transactions = [];
        this.cdr.detectChanges();
      }
    });
  }

  private formatDate(dateStr?: string): string {
    if (!dateStr) return 'Today';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return 'Today';
    }
  }
}
