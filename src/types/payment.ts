/**
 * Supported payment providers
 */
export enum PaymentProvider {
  STRIPE = 'stripe',
  PAYMAYA = 'paymaya',
  GCASH = 'gcash',
  PAYPAL = 'paypal',
}

/**
 * Payment status
 */
export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  CANCELED = 'canceled',
  REFUNDED = 'refunded',
}

/**
 * Currency codes
 */
export enum Currency {
  USD = 'USD',
  PHP = 'PHP',
  EUR = 'EUR',
  GBP = 'GBP',
}

/**
 * Base configuration for all payment connectors
 */
export interface PaymentConfig {
  apiKey: string;
  publicKey?: string;
  webhookSecret?: string;
  sandbox?: boolean;
}

/**
 * Money amount with currency
 */
export interface Money {
  amount: number; // in smallest currency unit (cents, centavos)
  currency: Currency;
}

/**
 * Customer information
 */
export interface Customer {
  id?: string;
  email: string;
  name?: string;
  phone?: string;
  metadata?: Record<string, any>;
}

/**
 * Line item for checkout
 */
export interface LineItem {
  name: string;
  description?: string;
  amount: number; // in smallest currency unit
  quantity: number;
  currency: Currency;
  metadata?: Record<string, any>;
}

/**
 * Checkout session options
 */
export interface CheckoutOptions {
  lineItems: LineItem[];
  customer?: Customer;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, any>;
}

/**
 * Checkout session result
 */
export interface CheckoutSession {
  id: string;
  url: string;
  status: PaymentStatus;
  amount: Money;
  customer?: Customer;
  metadata?: Record<string, any>;
  expiresAt?: Date;
}

/**
 * Payment intent options
 */
export interface PaymentIntentOptions {
  amount: number;
  currency: Currency;
  customer?: Customer;
  description?: string;
  metadata?: Record<string, any>;
}

/**
 * Payment intent result
 */
export interface PaymentIntent {
  id: string;
  status: PaymentStatus;
  amount: Money;
  customer?: Customer;
  clientSecret?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

/**
 * Refund options
 */
export interface RefundOptions {
  paymentId: string;
  amount?: number; // optional for partial refund
  reason?: string;
  metadata?: Record<string, any>;
}

/**
 * Refund result
 */
export interface Refund {
  id: string;
  paymentId: string;
  amount: Money;
  status: PaymentStatus;
  reason?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

/**
 * Subscription plan
 */
export interface SubscriptionPlan {
  id: string;
  name: string;
  amount: Money;
  interval: 'day' | 'week' | 'month' | 'year';
  intervalCount?: number;
  trialDays?: number;
  metadata?: Record<string, any>;
}

/**
 * Subscription options
 */
export interface SubscriptionOptions {
  customer: Customer;
  plan: SubscriptionPlan;
  trialDays?: number;
  metadata?: Record<string, any>;
}

/**
 * Subscription result
 */
export interface Subscription {
  id: string;
  customer: Customer;
  plan: SubscriptionPlan;
  status: 'active' | 'canceled' | 'past_due' | 'trialing';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  canceledAt?: Date;
  metadata?: Record<string, any>;
}

/**
 * Webhook event
 */
export interface WebhookEvent {
  id: string;
  type: string;
  provider: PaymentProvider;
  data: any;
  createdAt: Date;
}

/**
 * Base payment connector interface
 */
export interface PaymentConnector {
  /**
   * Provider identifier
   */
  readonly provider: PaymentProvider;

  /**
   * Create a checkout session
   */
  createCheckout(options: CheckoutOptions): Promise<CheckoutSession>;

  /**
   * Retrieve a checkout session
   */
  getCheckout(sessionId: string): Promise<CheckoutSession>;

  /**
   * Create a payment intent
   */
  createPaymentIntent(options: PaymentIntentOptions): Promise<PaymentIntent>;

  /**
   * Retrieve a payment intent
   */
  getPaymentIntent(intentId: string): Promise<PaymentIntent>;

  /**
   * Create a refund
   */
  createRefund(options: RefundOptions): Promise<Refund>;

  /**
   * Create a subscription
   */
  createSubscription(options: SubscriptionOptions): Promise<Subscription>;

  /**
   * Cancel a subscription
   */
  cancelSubscription(subscriptionId: string): Promise<Subscription>;

  /**
   * Verify webhook signature
   */
  verifyWebhook(payload: string | Buffer, signature: string): WebhookEvent;
}
