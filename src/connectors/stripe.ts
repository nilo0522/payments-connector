import Stripe from 'stripe';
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

export interface StripeConfig extends PaymentConfig {
  apiVersion?: string;
}

export class StripeConnector implements PaymentConnector {
  readonly provider = PaymentProvider.STRIPE;
  private stripe: Stripe;
  private webhookSecret?: string;

  constructor(config: StripeConfig) {
    if (!config.apiKey) {
      throw new AuthenticationError('Stripe API key is required');
    }

    this.stripe = new Stripe(config.apiKey, {
      apiVersion: '2025-02-24.acacia',
      typescript: true,
    });

    this.webhookSecret = config.webhookSecret;
  }

  /**
   * Create a checkout session
   */
  async createCheckout(options: CheckoutOptions): Promise<CheckoutSession> {
    try {
      const session = await this.stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: options.lineItems.map((item) => ({
          price_data: {
            currency: item.currency.toLowerCase(),
            product_data: {
              name: item.name,
              description: item.description,
            },
            unit_amount: item.amount,
          },
          quantity: item.quantity,
        })),
        customer_email: options.customer?.email,
        success_url: options.successUrl,
        cancel_url: options.cancelUrl,
        metadata: options.metadata,
      });

      return {
        id: session.id,
        url: session.url!,
        status: this.mapStatus(session.status),
        amount: {
          amount: session.amount_total || 0,
          currency: session.currency?.toUpperCase() as Currency || Currency.USD,
        },
        customer: options.customer,
        metadata: session.metadata || undefined,
        expiresAt: new Date(session.expires_at * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Retrieve a checkout session
   */
  async getCheckout(sessionId: string): Promise<CheckoutSession> {
    try {
      const session = await this.stripe.checkout.sessions.retrieve(sessionId);

      return {
        id: session.id,
        url: session.url || '',
        status: this.mapStatus(session.status),
        amount: {
          amount: session.amount_total || 0,
          currency: session.currency?.toUpperCase() as Currency || Currency.USD,
        },
        metadata: session.metadata || undefined,
        expiresAt: new Date(session.expires_at * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Create a payment intent
   */
  async createPaymentIntent(options: PaymentIntentOptions): Promise<PaymentIntent> {
    try {
      const intent = await this.stripe.paymentIntents.create({
        amount: options.amount,
        currency: options.currency.toLowerCase(),
        description: options.description,
        metadata: options.metadata,
      });

      return {
        id: intent.id,
        status: this.mapStatus(intent.status),
        amount: {
          amount: intent.amount,
          currency: intent.currency.toUpperCase() as Currency,
        },
        customer: options.customer,
        clientSecret: intent.client_secret || undefined,
        metadata: intent.metadata,
        createdAt: new Date(intent.created * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Retrieve a payment intent
   */
  async getPaymentIntent(intentId: string): Promise<PaymentIntent> {
    try {
      const intent = await this.stripe.paymentIntents.retrieve(intentId);

      return {
        id: intent.id,
        status: this.mapStatus(intent.status),
        amount: {
          amount: intent.amount,
          currency: intent.currency.toUpperCase() as Currency,
        },
        clientSecret: intent.client_secret || undefined,
        metadata: intent.metadata,
        createdAt: new Date(intent.created * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Create a refund
   */
  async createRefund(options: RefundOptions): Promise<Refund> {
    try {
      const refund = await this.stripe.refunds.create({
        payment_intent: options.paymentId,
        amount: options.amount,
        reason: options.reason as any,
        metadata: options.metadata,
      });

      return {
        id: refund.id,
        paymentId: refund.payment_intent as string,
        amount: {
          amount: refund.amount,
          currency: refund.currency?.toUpperCase() as Currency || Currency.USD,
        },
        status: this.mapStatus(refund.status),
        reason: refund.reason || undefined,
        metadata: refund.metadata || undefined,
        createdAt: new Date(refund.created * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Create a subscription
   */
  async createSubscription(options: SubscriptionOptions): Promise<Subscription> {
    try {
      // Create or get customer
      let customerId = options.customer.id;
      if (!customerId) {
        const customer = await this.stripe.customers.create({
          email: options.customer.email,
          name: options.customer.name,
          phone: options.customer.phone,
          metadata: options.customer.metadata,
        });
        customerId = customer.id;
      }

      // Create or get price
      const price = await this.stripe.prices.create({
        currency: options.plan.amount.currency.toLowerCase(),
        unit_amount: options.plan.amount.amount,
        recurring: {
          interval: options.plan.interval,
          interval_count: options.plan.intervalCount || 1,
        },
        product_data: {
          name: options.plan.name,
        },
      });

      // Create subscription
      const subscription = await this.stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: price.id }],
        trial_period_days: options.trialDays || options.plan.trialDays,
        metadata: options.metadata,
      });

      return {
        id: subscription.id,
        customer: { ...options.customer, id: customerId },
        plan: options.plan,
        status: subscription.status as any,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        canceledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000) : undefined,
        metadata: subscription.metadata,
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Cancel a subscription
   */
  async cancelSubscription(subscriptionId: string): Promise<Subscription> {
    try {
      const subscription = await this.stripe.subscriptions.cancel(subscriptionId);

      return {
        id: subscription.id,
        customer: { email: '', id: subscription.customer as string },
        plan: {
          id: subscription.items.data[0]?.price.id || '',
          name: '',
          amount: { amount: 0, currency: Currency.USD },
          interval: 'month',
        },
        status: subscription.status as any,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        canceledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000) : undefined,
        metadata: subscription.metadata,
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Verify webhook signature
   */
  verifyWebhook(payload: string | Buffer, signature: string): WebhookEvent {
    if (!this.webhookSecret) {
      throw new AuthenticationError('Webhook secret not configured');
    }

    try {
      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        this.webhookSecret
      );

      return {
        id: event.id,
        type: event.type,
        provider: PaymentProvider.STRIPE,
        data: event.data.object,
        createdAt: new Date(event.created * 1000),
      };
    } catch (error) {
      throw new InvalidRequestError('Invalid webhook signature');
    }
  }

  /**
   * Map Stripe status to our unified status
   */
  private mapStatus(status: string | null): PaymentStatus {
    switch (status) {
      case 'open':
      case 'unpaid':
        return PaymentStatus.PENDING;
      case 'processing':
        return PaymentStatus.PROCESSING;
      case 'complete':
      case 'paid':
      case 'succeeded':
        return PaymentStatus.SUCCEEDED;
      case 'canceled':
        return PaymentStatus.CANCELED;
      case 'failed':
        return PaymentStatus.FAILED;
      case 'refunded':
        return PaymentStatus.REFUNDED;
      default:
        return PaymentStatus.PENDING;
    }
  }

  /**
   * Handle Stripe errors
   */
  private handleStripeError(error: any): Error {
    if (error instanceof Stripe.errors.StripeError) {
      switch (error.type) {
        case 'StripeAuthenticationError':
          return new AuthenticationError(error.message, error.code);
        case 'StripeInvalidRequestError':
          return new InvalidRequestError(error.message, error.code);
        case 'StripeCardError':
          return new PaymentDeclinedError(error.message, error.code);
        case 'StripeRateLimitError':
          return new ApiError(error.message, error.code, 429);
        default:
          return new ApiError(error.message, error.code, error.statusCode);
      }
    }
    return error;
  }
}
