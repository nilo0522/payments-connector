# @nilobot/payments

**Unified payment integration for Stripe, PayMaya, GCash, and more.** A type-safe, developer-friendly SDK for accepting payments in your Node.js applications.

[![npm version](https://badge.fury.io/js/@nilobot%2Fpayments.svg)](https://www.npmjs.com/package/@nilobot/payments)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## 🚀 Features

- ✅ **Unified API** - Same interface for all payment providers
- ✅ **Type-Safe** - Full TypeScript support with comprehensive types
- ✅ **Multiple Providers** - Stripe, PayMaya (more coming soon)
- ✅ **Framework Agnostic** - Works with Next.js, Express, NestJS, etc.
- ✅ **Subscriptions** - Built-in support for recurring payments
- ✅ **Webhooks** - Secure webhook verification
- ✅ **Error Handling** - Consistent error types across providers
- ✅ **Philippine Market** - First-class support for PayMaya and GCash

## 📦 Installation

```bash
npm install @nilobot/payments
# or
pnpm add @nilobot/payments
# or
yarn add @nilobot/payments
```

## 🎯 Quick Start

### Stripe Integration

```typescript
import { StripeConnector, Currency } from '@nilobot/payments';

const stripe = new StripeConnector({
  apiKey: process.env.STRIPE_SECRET_KEY!,
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
});

// Create a checkout session
const session = await stripe.createCheckout({
  lineItems: [
    {
      name: 'Pro Plan',
      description: 'Monthly subscription',
      amount: 2999, // $29.99 in cents
      quantity: 1,
      currency: Currency.USD,
    },
  ],
  customer: {
    email: 'customer@example.com',
    name: 'John Doe',
  },
  successUrl: 'https://yourapp.com/success',
  cancelUrl: 'https://yourapp.com/cancel',
});

// Redirect user to session.url
console.log('Checkout URL:', session.url);
```

### PayMaya Integration (Philippines)

```typescript
import { PayMayaConnector, Currency } from '@nilobot/payments';

const paymaya = new PayMayaConnector({
  checkoutSecretKey: process.env.PAYMAYA_SECRET_KEY!,
  sandbox: true, // Use sandbox for testing
});

// Create a checkout session
const session = await paymaya.createCheckout({
  lineItems: [
    {
      name: 'Premium Package',
      description: 'One-time payment',
      amount: 149900, // ₱1,499.00 in centavos
      quantity: 1,
      currency: Currency.PHP,
    },
  ],
  customer: {
    email: 'juan@example.com',
    name: 'Juan Dela Cruz',
    phone: '+639123456789',
  },
  successUrl: 'https://yourapp.com/success',
  cancelUrl: 'https://yourapp.com/cancel',
});

console.log('Checkout URL:', session.url);
```

## 🔧 Usage Examples

### Creating a Payment Intent

```typescript
const intent = await stripe.createPaymentIntent({
  amount: 5000, // $50.00
  currency: Currency.USD,
  customer: {
    email: 'customer@example.com',
  },
  description: 'Order #1234',
  metadata: {
    orderId: '1234',
    userId: 'user_123',
  },
});

console.log('Client Secret:', intent.clientSecret);
```

### Creating a Subscription

```typescript
const subscription = await stripe.createSubscription({
  customer: {
    email: 'customer@example.com',
    name: 'Jane Smith',
  },
  plan: {
    id: 'plan_monthly',
    name: 'Monthly Plan',
    amount: {
      amount: 1999, // $19.99
      currency: Currency.USD,
    },
    interval: 'month',
    trialDays: 7, // 7-day free trial
  },
  metadata: {
    userId: 'user_456',
  },
});

console.log('Subscription ID:', subscription.id);
console.log('Status:', subscription.status);
```

### Processing Refunds

```typescript
const refund = await stripe.createRefund({
  paymentId: 'pi_1234567890',
  amount: 5000, // Partial refund of $50.00
  reason: 'Customer requested refund',
  metadata: {
    requestedBy: 'admin',
  },
});

console.log('Refund ID:', refund.id);
console.log('Status:', refund.status);
```

### Webhook Handling

```typescript
// Next.js API Route example
import { StripeConnector } from '@nilobot/payments';

const stripe = new StripeConnector({
  apiKey: process.env.STRIPE_SECRET_KEY!,
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
});

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature')!;

  try {
    const event = stripe.verifyWebhook(body, signature);

    switch (event.type) {
      case 'checkout.session.completed':
        // Handle successful payment
        console.log('Payment succeeded:', event.data);
        break;
      case 'payment_intent.payment_failed':
        // Handle failed payment
        console.log('Payment failed:', event.data);
        break;
      default:
        console.log('Unhandled event:', event.type);
    }

    return new Response('OK', { status: 200 });
  } catch (error) {
    console.error('Webhook error:', error);
    return new Response('Webhook Error', { status: 400 });
  }
}
```

## 📚 API Reference

### Connectors

#### `StripeConnector`

```typescript
const stripe = new StripeConnector({
  apiKey: string;
  webhookSecret?: string;
});
```

#### `PayMayaConnector`

```typescript
const paymaya = new PayMayaConnector({
  checkoutSecretKey: string;
  webhookSecret?: string;
  sandbox?: boolean; // Use sandbox environment
});
```

### Methods

All connectors implement the `PaymentConnector` interface:

#### `createCheckout(options: CheckoutOptions): Promise<CheckoutSession>`

Create a hosted checkout session.

#### `getCheckout(sessionId: string): Promise<CheckoutSession>`

Retrieve checkout session details.

#### `createPaymentIntent(options: PaymentIntentOptions): Promise<PaymentIntent>`

Create a payment intent for custom checkout flows.

#### `getPaymentIntent(intentId: string): Promise<PaymentIntent>`

Retrieve payment intent details.

#### `createRefund(options: RefundOptions): Promise<Refund>`

Process a full or partial refund.

#### `createSubscription(options: SubscriptionOptions): Promise<Subscription>`

Create a recurring subscription.

#### `cancelSubscription(subscriptionId: string): Promise<Subscription>`

Cancel an active subscription.

#### `verifyWebhook(payload: string | Buffer, signature: string): WebhookEvent`

Verify and parse webhook events.

## 🌍 Supported Providers

| Provider | Status | Features |
|----------|--------|----------|
| Stripe | ✅ Live | Checkout, Payments, Subscriptions, Refunds, Webhooks |
| PayMaya | ✅ Live | Checkout, Payments, Refunds, Webhooks |
| GCash | 🚧 Coming Soon | - |
| PayPal | 🚧 Coming Soon | - |
| Xendit | 🚧 Coming Soon | - |

## 💡 Framework Examples

### Next.js (App Router)

```typescript
// app/api/checkout/route.ts
import { StripeConnector } from '@nilobot/payments';

const stripe = new StripeConnector({
  apiKey: process.env.STRIPE_SECRET_KEY!,
});

export async function POST(request: Request) {
  const body = await request.json();

  const session = await stripe.createCheckout({
    lineItems: body.items,
    customer: body.customer,
    successUrl: `${process.env.NEXT_PUBLIC_URL}/success`,
    cancelUrl: `${process.env.NEXT_PUBLIC_URL}/cancel`,
  });

  return Response.json({ url: session.url });
}
```

### Express.js

```typescript
import express from 'express';
import { StripeConnector } from '@nilobot/payments';

const app = express();
const stripe = new StripeConnector({
  apiKey: process.env.STRIPE_SECRET_KEY!,
});

app.post('/create-checkout', async (req, res) => {
  const session = await stripe.createCheckout(req.body);
  res.json({ url: session.url });
});

app.listen(3000);
```

## 🔒 Security Best Practices

1. **Never expose secret keys** - Keep API keys in environment variables
2. **Verify webhooks** - Always verify webhook signatures
3. **Use HTTPS** - Ensure all payment endpoints use HTTPS
4. **Validate amounts** - Double-check amounts on the server side
5. **Log events** - Keep audit logs of all payment operations

## 🛠️ Error Handling

```typescript
import {
  AuthenticationError,
  InvalidRequestError,
  PaymentDeclinedError,
  ApiError,
} from '@nilobot/payments';

try {
  const session = await stripe.createCheckout(options);
} catch (error) {
  if (error instanceof AuthenticationError) {
    console.error('Invalid API key');
  } else if (error instanceof PaymentDeclinedError) {
    console.error('Payment was declined');
  } else if (error instanceof InvalidRequestError) {
    console.error('Invalid request:', error.message);
  } else {
    console.error('Unexpected error:', error);
  }
}
```

## 📄 License

MIT © [nilobot](https://github.com/nilo0522)

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📞 Support

- 📧 Email: support@nilobot.com
- 🐛 Issues: [GitHub Issues](https://github.com/nilo0522/payments/issues)
- 📖 Docs: [Documentation](https://github.com/nilo0522/payments#readme)

## 🗺️ Roadmap

- [x] Stripe integration
- [x] PayMaya integration
- [ ] GCash integration
- [ ] PayPal integration
- [ ] Xendit integration
- [ ] Payment links
- [ ] Invoice generation
- [ ] Customer portal
- [ ] Analytics dashboard

---

Built with ❤️ in the Philippines 🇵🇭
