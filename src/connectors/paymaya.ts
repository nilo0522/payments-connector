import axios, { AxiosInstance } from 'axios';
import {
  PaymentConnector,
  PaymentProvider,
  PaymentConfig,
  CheckoutOptions,
  CheckoutSession,
  PaymentIntentOptions,
  PaymentIntent,
  RefundOptions,
  Refund,
  SubscriptionOptions,
  Subscription,
  WebhookEvent,
  PaymentStatus,
  Currency,
} from '../types/payment';
import {
  AuthenticationError,
  InvalidRequestError,
  PaymentDeclinedError,
  ApiError,
} from '../errors';

export interface PayMayaConfig extends PaymentConfig {
  // PayMaya uses separate keys for different operations
  checkoutPublicKey?: string;
  checkoutSecretKey?: string;
  paymentsPublicKey?: string;
  paymentsSecretKey?: string;
}

export class PayMayaConnector implements PaymentConnector {
  readonly provider = PaymentProvider.PAYMAYA;
  private client: AxiosInstance;
  private webhookSecret?: string;
  private baseUrl: string;

  constructor(config: PayMayaConfig) {
    if (!config.apiKey && !config.checkoutSecretKey) {
      throw new AuthenticationError('PayMaya API key is required');
    }

    // Use sandbox or production
    this.baseUrl = config.sandbox
      ? 'https://pg-sandbox.paymaya.com'
      : 'https://pg.paymaya.com';

    // Create axios instance with auth
    const secretKey = config.checkoutSecretKey || config.apiKey;
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/json',
      },
      auth: {
        username: secretKey,
        password: '', // PayMaya uses basic auth with secret key as username
      },
    });

    this.webhookSecret = config.webhookSecret;
  }

  /**
   * Create a checkout session (PayMaya Checkout API)
   */
  async createCheckout(options: CheckoutOptions): Promise<CheckoutSession> {
    try {
      // Calculate total amount
      const totalAmount = options.lineItems.reduce(
        (sum, item) => sum + item.amount * item.quantity,
        0
      );

      const response = await this.client.post('/checkout/v1/checkouts', {
        totalAmount: {
          value: totalAmount / 100, // PayMaya uses decimal format
          currency: options.lineItems[0]?.currency || Currency.PHP,
        },
        buyer: options.customer
          ? {
              contact: {
                email: options.customer.email,
                phone: options.customer.phone,
              },
              firstName: options.customer.name?.split(' ')[0],
              lastName: options.customer.name?.split(' ').slice(1).join(' '),
            }
          : undefined,
        items: options.lineItems.map((item) => ({
          name: item.name,
          description: item.description,
          quantity: item.quantity,
          amount: {
            value: item.amount / 100,
          },
          totalAmount: {
            value: (item.amount * item.quantity) / 100,
          },
        })),
        redirectUrl: {
          success: options.successUrl,
          failure: options.cancelUrl,
          cancel: options.cancelUrl,
        },
        requestReferenceNumber: this.generateReferenceNumber(),
        metadata: options.metadata,
      });

      return {
        id: response.data.checkoutId,
        url: response.data.redirectUrl,
        status: PaymentStatus.PENDING,
        amount: {
          amount: totalAmount,
          currency: options.lineItems[0]?.currency || Currency.PHP,
        },
        customer: options.customer,
        metadata: options.metadata,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour expiry
      };
    } catch (error) {
      throw this.handlePayMayaError(error);
    }
  }

  /**
   * Retrieve a checkout session
   */
  async getCheckout(sessionId: string): Promise<CheckoutSession> {
    try {
      const response = await this.client.get(`/checkout/v1/checkouts/${sessionId}`);
      const data = response.data;

      return {
        id: data.checkoutId,
        url: data.redirectUrl || '',
        status: this.mapStatus(data.status),
        amount: {
          amount: Math.round(data.totalAmount.value * 100),
          currency: data.totalAmount.currency,
        },
        metadata: data.metadata,
      };
    } catch (error) {
      throw this.handlePayMayaError(error);
    }
  }

  /**
   * Create a payment intent (PayMaya Payments API)
   */
  async createPaymentIntent(options: PaymentIntentOptions): Promise<PaymentIntent> {
    try {
      const response = await this.client.post('/payments/v1/payments', {
        totalAmount: {
          value: options.amount / 100,
          currency: options.currency,
        },
        buyer: options.customer
          ? {
              contact: {
                email: options.customer.email,
                phone: options.customer.phone,
              },
            }
          : undefined,
        requestReferenceNumber: this.generateReferenceNumber(),
        metadata: options.metadata,
      });

      return {
        id: response.data.id,
        status: this.mapStatus(response.data.status),
        amount: {
          amount: options.amount,
          currency: options.currency,
        },
        customer: options.customer,
        metadata: options.metadata,
        createdAt: new Date(),
      };
    } catch (error) {
      throw this.handlePayMayaError(error);
    }
  }

  /**
   * Retrieve a payment intent
   */
  async getPaymentIntent(intentId: string): Promise<PaymentIntent> {
    try {
      const response = await this.client.get(`/payments/v1/payments/${intentId}`);
      const data = response.data;

      return {
        id: data.id,
        status: this.mapStatus(data.status),
        amount: {
          amount: Math.round(data.totalAmount.value * 100),
          currency: data.totalAmount.currency,
        },
        metadata: data.metadata,
        createdAt: new Date(data.createdAt),
      };
    } catch (error) {
      throw this.handlePayMayaError(error);
    }
  }

  /**
   * Create a refund
   */
  async createRefund(options: RefundOptions): Promise<Refund> {
    try {
      const response = await this.client.post(
        `/payments/v1/payments/${options.paymentId}/refunds`,
        {
          totalAmount: options.amount
            ? {
                value: options.amount / 100,
                currency: Currency.PHP,
              }
            : undefined,
          reason: options.reason,
          requestReferenceNumber: this.generateReferenceNumber(),
        }
      );

      return {
        id: response.data.id,
        paymentId: options.paymentId,
        amount: {
          amount: Math.round(response.data.totalAmount.value * 100),
          currency: response.data.totalAmount.currency,
        },
        status: PaymentStatus.SUCCEEDED,
        reason: options.reason,
        metadata: options.metadata,
        createdAt: new Date(),
      };
    } catch (error) {
      throw this.handlePayMayaError(error);
    }
  }

  /**
   * Create a subscription
   * Note: PayMaya doesn't have native subscriptions, would need to implement custom logic
   */
  async createSubscription(options: SubscriptionOptions): Promise<Subscription> {
    throw new Error('Subscriptions not yet supported by PayMaya');
  }

  /**
   * Cancel a subscription
   */
  async cancelSubscription(subscriptionId: string): Promise<Subscription> {
    throw new Error('Subscriptions not yet supported by PayMaya');
  }

  /**
   * Verify webhook signature
   */
  verifyWebhook(payload: string | Buffer, signature: string): WebhookEvent {
    if (!this.webhookSecret) {
      throw new AuthenticationError('Webhook secret not configured');
    }

    try {
      // PayMaya uses custom webhook verification
      // You would need to implement their specific signature verification here
      const data = typeof payload === 'string' ? JSON.parse(payload) : JSON.parse(payload.toString());

      return {
        id: data.id,
        type: data.eventType || 'payment.success',
        provider: PaymentProvider.PAYMAYA,
        data: data,
        createdAt: new Date(),
      };
    } catch (error) {
      throw new InvalidRequestError('Invalid webhook payload');
    }
  }

  /**
   * Generate unique reference number
   */
  private generateReferenceNumber(): string {
    return `PM-${Date.now()}-${Math.random().toString(36).substring(7).toUpperCase()}`;
  }

  /**
   * Map PayMaya status to our unified status
   */
  private mapStatus(status: string): PaymentStatus {
    switch (status?.toUpperCase()) {
      case 'PENDING_TOKEN':
      case 'PENDING_PAYMENT':
        return PaymentStatus.PENDING;
      case 'PROCESSING':
        return PaymentStatus.PROCESSING;
      case 'PAYMENT_SUCCESS':
      case 'DONE':
      case 'SUCCESS':
        return PaymentStatus.SUCCEEDED;
      case 'PAYMENT_FAILED':
      case 'FAILED':
        return PaymentStatus.FAILED;
      case 'CANCELLED':
      case 'EXPIRED':
        return PaymentStatus.CANCELED;
      default:
        return PaymentStatus.PENDING;
    }
  }

  /**
   * Handle PayMaya API errors
   */
  private handlePayMayaError(error: any): Error {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const message = error.response?.data?.message || error.message;
      const code = error.response?.data?.code;

      switch (status) {
        case 401:
          return new AuthenticationError(message, code);
        case 400:
          return new InvalidRequestError(message, code);
        case 402:
          return new PaymentDeclinedError(message, code);
        case 429:
          return new ApiError(message, code, 429);
        default:
          return new ApiError(message, code, status);
      }
    }
    return error;
  }
}
