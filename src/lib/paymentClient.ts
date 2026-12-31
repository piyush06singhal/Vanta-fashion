import { BagItem, DeliveryMethodId, PreviewOrderItem } from '../types';
import { auth } from './firebase';

export interface PaymentGatewayStatusResponse {
  configured: boolean;
  mode: 'test' | 'live' | 'unconfigured';
  provider: 'razorpay';
  webhookConfigured: boolean;
  keyId: string | null;
}

export interface ServerQuoteLineItem {
  productId: string;
  sku: string;
  name: string;
  colorId: string;
  colorName: string;
  size: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
  image: string;
  objectPosition?: string;
  filterClass?: string;
  availableStock: number | null;
  priceSource: 'firestore' | 'bundled';
}

export interface ServerOrderQuote {
  items: ServerQuoteLineItem[];
  totalUnits: number;
  subtotalInr: number;
  shippingInr: number;
  promoCode?: string;
  promoDiscountInr: number;
  promoMessage?: string;
  giftCardCode?: string;
  giftCardAppliedInr: number;
  giftCardAvailableInr: number;
  giftCardMessage?: string;
  loyaltyPointsApplied: number;
  loyaltyDiscountInr: number;
  loyaltyAvailablePoints: number;
  loyaltyMessage?: string;
  discountInr: number;
  orderTotalInr: number;
  payableInr: number;
  payablePaise: number;
  deliveryMethod: DeliveryMethodId;
  freeShippingThresholdInr: number;
  settingsSource: 'firestore' | 'default';
  quotedAt: string;
}

export interface QuoteParams {
  items: BagItem[];
  deliveryMethod: DeliveryMethodId;
  promoCode?: string;
  giftCardCode?: string;
  loyaltyPointsToRedeem?: number;
}

async function getBearerHeader(): Promise<string> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Please sign in to continue.');
  return `Bearer ${token}`;
}

export async function fetchPaymentGatewayStatus(): Promise<PaymentGatewayStatusResponse> {
  const resp = await fetch('/api/payments/status');
  if (!resp.ok) {
    return { configured: false, mode: 'unconfigured', provider: 'razorpay', webhookConfigured: false, keyId: null };
  }
  return (await resp.json()) as PaymentGatewayStatusResponse;
}

export async function fetchServerOrderQuote(params: QuoteParams): Promise<ServerOrderQuote> {
  const authorization = await getBearerHeader();
  const resp = await fetch('/api/payments/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authorization },
    body: JSON.stringify({
      items: params.items.map((it) => ({
        productId: it.productId,
        colorId: it.colorId,
        size: it.size,
        quantity: it.quantity,
      })),
      deliveryMethod: params.deliveryMethod,
      promoCode: params.promoCode || undefined,
      giftCardCode: params.giftCardCode || undefined,
      loyaltyPointsToRedeem: params.loyaltyPointsToRedeem || 0,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as ServerOrderQuote & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'Unable to verify order pricing with server.');
  }
  return data;
}

export async function reserveOrderStockOnServer(
  orderRef: string,
  params: QuoteParams
): Promise<ServerOrderQuote> {
  const authorization = await getBearerHeader();
  const resp = await fetch('/api/orders/reserve-stock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authorization },
    body: JSON.stringify({
      orderRef,
      items: params.items.map((it) => ({
        productId: it.productId,
        colorId: it.colorId,
        size: it.size,
        quantity: it.quantity,
      })),
      deliveryMethod: params.deliveryMethod,
      promoCode: params.promoCode || undefined,
      giftCardCode: params.giftCardCode || undefined,
      loyaltyPointsToRedeem: params.loyaltyPointsToRedeem || 0,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as { quote?: ServerOrderQuote; error?: string };
  if (!resp.ok || !data.quote) {
    throw new Error(data.error || 'Unable to reserve inventory for your order.');
  }
  return data.quote;
}

export async function releaseOrderStockOnServer(orderRef: string): Promise<void> {
  try {
    const authorization = await getBearerHeader();
    await fetch('/api/orders/release-stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authorization },
      body: JSON.stringify({ orderRef }),
    });
  } catch {
    // Non-blocking release (reservations auto-expire after 20 min)
  }
}

export async function createRazorpayOrderOnServer(
  orderRef: string,
  params: QuoteParams
): Promise<{
  razorpayOrderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
  mode: 'test' | 'live';
  quote: ServerOrderQuote;
}> {
  const authorization = await getBearerHeader();
  const resp = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authorization },
    body: JSON.stringify({
      orderRef,
      items: params.items.map((it) => ({
        productId: it.productId,
        colorId: it.colorId,
        size: it.size,
        quantity: it.quantity,
      })),
      deliveryMethod: params.deliveryMethod,
      promoCode: params.promoCode || undefined,
      giftCardCode: params.giftCardCode || undefined,
      loyaltyPointsToRedeem: params.loyaltyPointsToRedeem || 0,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    razorpayOrderId?: string;
    amountPaise?: number;
    currency?: 'INR';
    keyId?: string;
    mode?: 'test' | 'live';
    quote?: ServerOrderQuote;
    error?: string;
  };
  if (!resp.ok || !data.razorpayOrderId || !data.keyId || !data.quote) {
    throw new Error(data.error || 'Unable to initiate Razorpay payment.');
  }
  return {
    razorpayOrderId: data.razorpayOrderId,
    amountPaise: Number(data.amountPaise ?? 0),
    currency: 'INR',
    keyId: data.keyId,
    mode: data.mode === 'live' ? 'live' : 'test',
    quote: data.quote,
  };
}

export async function verifyRazorpayPaymentOnServer(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  customerName?: string;
  items?: PreviewOrderItem[];
}): Promise<{
  verified: boolean;
  orderRef: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  status: string;
}> {
  const authorization = await getBearerHeader();
  const resp = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authorization },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    verified?: boolean;
    orderRef?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    status?: string;
    error?: string;
  };
  if (!resp.ok || !data.verified || !data.razorpayPaymentId) {
    throw new Error(data.error || 'Payment signature verification failed.');
  }
  return {
    verified: true,
    orderRef: String(data.orderRef ?? ''),
    razorpayOrderId: String(data.razorpayOrderId ?? payload.razorpay_order_id),
    razorpayPaymentId: String(data.razorpayPaymentId),
    status: String(data.status ?? 'paid'),
  };
}

export async function sendOrderConfirmationEmailClient(params: {
  orderRef: string;
  customerName: string;
  totalInr: number;
  paymentStatusLabel: string;
  items: PreviewOrderItem[];
}): Promise<void> {
  try {
    const authorization = await getBearerHeader();
    await fetch('/api/orders/notify-confirmation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authorization },
      body: JSON.stringify(params),
    });
  } catch {
    // Non-blocking email dispatch
  }
}

export async function issueRazorpayRefundAdmin(params: {
  paymentId: string;
  amountInr?: number;
  reason?: string;
}): Promise<{ refundId: string; paymentId: string; amountInr: number; status: string }> {
  const authorization = await getBearerHeader();
  const resp = await fetch('/api/payments/refund', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authorization },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    refundId?: string;
    paymentId?: string;
    amountInr?: number;
    status?: string;
    error?: string;
  };
  if (!resp.ok || !data.refundId) {
    throw new Error(data.error || 'Refund request failed.');
  }
  return {
    refundId: data.refundId,
    paymentId: String(data.paymentId ?? params.paymentId),
    amountInr: Number(data.amountInr ?? params.amountInr ?? 0),
    status: String(data.status ?? 'processed'),
  };
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => {
    open: () => void;
    on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
  };
}

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as RazorpayWindow).Razorpay) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-vanta-razorpay="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          existing.remove();
          reject(new Error('Failed to load Razorpay Checkout.'));
        },
        { once: true }
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.vantaRazorpay = 'true';
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('Unable to load Razorpay Checkout SDK.'));
    };
    document.head.appendChild(script);
  });
}

export async function openRazorpayCheckoutModal(options: {
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  orderRef: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}): Promise<{
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}> {
  await loadRazorpayScript();
  const RazorpayCtor = (window as RazorpayWindow).Razorpay;
  if (!RazorpayCtor) {
    throw new Error('Razorpay Checkout failed to initialize.');
  }

  return new Promise((resolve, reject) => {
    const instance = new RazorpayCtor({
      key: options.keyId,
      amount: options.amountPaise,
      currency: 'INR',
      name: 'VANTA',
      description: `Order ${options.orderRef}`,
      order_id: options.razorpayOrderId,
      prefill: {
        name: options.customerName,
        email: options.customerEmail,
        contact: options.customerPhone,
      },
      theme: { color: '#111111' },
      handler: (response: {
        razorpay_order_id?: string;
        razorpay_payment_id?: string;
        razorpay_signature?: string;
      }) => {
        if (
          !response.razorpay_order_id ||
          !response.razorpay_payment_id ||
          !response.razorpay_signature
        ) {
          reject(new Error('Incomplete payment response received from Razorpay.'));
          return;
        }
        resolve({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss: () => reject(new Error('Payment checkout was cancelled.')),
      },
    });
    instance.on('payment.failed', (resp) => {
      reject(new Error(resp?.error?.description || 'Payment failed in Razorpay.'));
    });
    instance.open();
  });
}
