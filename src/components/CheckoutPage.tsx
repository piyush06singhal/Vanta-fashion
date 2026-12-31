import { FormEvent, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  Lock,
} from 'lucide-react';
import {
  BagItem,
  CheckoutDraft,
  CustomerAddress,
  PreviewOrder,
  Product,
  PromotionRecord,
  StoreSettings,
  UserProfile,
} from '../types';
import { formatInr } from '../data/catalog';
import { lookupGiftCardByCode } from '../lib/growthStore';
import {
  PaymentGatewayStatusResponse,
  ServerOrderQuote,
  createRazorpayOrderOnServer,
  fetchPaymentGatewayStatus,
  fetchServerOrderQuote,
  openRazorpayCheckoutModal,
  releaseOrderStockOnServer,
  reserveOrderStockOnServer,
  sendOrderConfirmationEmailClient,
  verifyRazorpayPaymentOnServer,
} from '../lib/paymentClient';
import {
  CheckoutFieldErrors,
  DELIVERY_OPTIONS,
  FREE_SHIPPING_THRESHOLD,
  INDIAN_STATES,
  PAYMENT_OPTIONS,
  computeBagSummary,
  generateOrderReference,
  toOrderItems,
  validateCheckoutDraft,
} from '../utils/commerce';
import { EditorialImage } from './EditorialImage';

interface CheckoutPageProps {
  items: BagItem[];
  products: Product[];
  draft: CheckoutDraft;
  profile?: UserProfile | null;
  savedAddresses?: CustomerAddress[];
  settings?: StoreSettings;
  appliedPromo?: PromotionRecord | null;
  isNewCustomer?: boolean;
  onChangeDraft: (next: CheckoutDraft) => void;
  onBackToBag: () => void;
  onContinueShopping: () => void;
  onCompleteOrder: (order: PreviewOrder) => Promise<void>;
}

const INPUT_BASE =
  'mt-2 w-full border-b bg-transparent py-2.5 text-sm text-[#111111] placeholder-[#595651]/65 outline-none transition-colors';

function fieldClass(hasError: boolean): string {
  return `${INPUT_BASE} ${
    hasError
      ? 'border-[#7A2E2A] focus:border-[#7A2E2A]'
      : 'border-[#111111]/30 focus:border-[#111111]'
  }`;
}

export function CheckoutPage({
  items,
  products,
  draft,
  profile,
  savedAddresses = [],
  settings,
  appliedPromo = null,
  isNewCustomer = true,
  onChangeDraft,
  onBackToBag,
  onContinueShopping,
  onCompleteOrder,
}: CheckoutPageProps) {
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [appliedGiftCode, setAppliedGiftCode] = useState('');
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);
  const [checkingGift, setCheckingGift] = useState(false);
  const [loyaltyInput, setLoyaltyInput] = useState('');
  const [appliedLoyaltyPts, setAppliedLoyaltyPts] = useState(0);
  const [loyaltyFeedback, setLoyaltyFeedback] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentGatewayStatusResponse | null>(null);
  const [serverQuote, setServerQuote] = useState<ServerOrderQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const prefilledRef = useRef(false);

  useEffect(() => {
    let active = true;
    void fetchPaymentGatewayStatus().then((st) => {
      if (active) setPaymentStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (prefilledRef.current) return;
    if (!profile && savedAddresses.length === 0) return;

    const defaultAddr =
      savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0] ?? null;
    const nextDraft: CheckoutDraft = { ...draft };
    let changed = false;

    if (!nextDraft.fullName && (defaultAddr?.fullName || profile?.fullName)) {
      nextDraft.fullName = defaultAddr?.fullName || profile?.fullName || '';
      changed = true;
    }
    if (!nextDraft.email && profile?.email) {
      nextDraft.email = profile.email;
      changed = true;
    }
    if (!nextDraft.phone && (defaultAddr?.phone || profile?.phone)) {
      nextDraft.phone = defaultAddr?.phone || profile?.phone || '';
      changed = true;
    }
    if (!nextDraft.line1 && defaultAddr) {
      nextDraft.line1 = defaultAddr.line1;
      nextDraft.line2 = defaultAddr.line2 ?? '';
      nextDraft.city = defaultAddr.city;
      nextDraft.state = defaultAddr.state;
      nextDraft.postalCode = defaultAddr.postalCode;
      nextDraft.country = defaultAddr.country || 'India';
      changed = true;
    }

    prefilledRef.current = true;
    if (changed) {
      onChangeDraft(nextDraft);
    }
  }, [profile, savedAddresses, draft, onChangeDraft]);

  const summary = computeBagSummary(items, products, draft.deliveryMethod, 0, {
    appliedPromo,
    isNewCustomer,
    freeShippingThresholdInr: settings?.freeShippingThresholdInr ?? FREE_SHIPPING_THRESHOLD,
    standardShippingInr: settings?.standardShippingInr,
    expressShippingInr: settings?.expressShippingInr,
  });

  useEffect(() => {
    if (items.length === 0) {
      setServerQuote(null);
      return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    setQuoteError(null);
    const timer = setTimeout(() => {
      void fetchServerOrderQuote({
        items,
        deliveryMethod: draft.deliveryMethod,
        promoCode: appliedPromo?.code,
        giftCardCode: appliedGiftCode || undefined,
        loyaltyPointsToRedeem: appliedLoyaltyPts || 0,
      })
        .then((q) => {
          if (cancelled) return;
          setServerQuote(q);
          if (appliedGiftCode && q.giftCardMessage) setGiftFeedback(q.giftCardMessage);
          if (appliedLoyaltyPts > 0 && q.loyaltyMessage) setLoyaltyFeedback(q.loyaltyMessage);
        })
        .catch((err) => {
          if (cancelled) return;
          setQuoteError(err instanceof Error ? err.message : 'Unable to verify pricing.');
        })
        .finally(() => {
          if (!cancelled) setQuoteLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [items, draft.deliveryMethod, appliedPromo?.code, appliedGiftCode, appliedLoyaltyPts]);

  const effectiveSubtotal = serverQuote ? serverQuote.subtotalInr : summary.subtotalInr;
  const effectiveShipping = serverQuote ? serverQuote.shippingInr : summary.shippingInr;
  const effectiveDiscount = serverQuote ? serverQuote.discountInr : summary.discountInr;
  const effectiveOrderTotal = serverQuote ? serverQuote.orderTotalInr : summary.grandTotalInr;
  const effectiveGiftApplied = serverQuote ? serverQuote.giftCardAppliedInr : 0;
  const effectivePayable = serverQuote ? serverQuote.payableInr : summary.grandTotalInr;

  const handleVerifyGiftCard = async () => {
    const code = giftCodeInput.trim().toUpperCase();
    if (!code) {
      setAppliedGiftCode('');
      setGiftFeedback('Enter a gift card code to apply its balance.');
      return;
    }
    setCheckingGift(true);
    setGiftFeedback(null);
    try {
      const card = await lookupGiftCardByCode(code);
      if (!card) {
        setAppliedGiftCode('');
        setGiftFeedback('Gift card code not found.');
      } else if (card.status !== 'active' || card.currentBalanceInr <= 0) {
        setAppliedGiftCode('');
        setGiftFeedback(`Card ${card.code} is ${card.status} (balance ${formatInr(card.currentBalanceInr)}).`);
      } else {
        setAppliedGiftCode(card.code);
        setGiftFeedback(
          `Applied ${card.code} (available ${formatInr(card.currentBalanceInr)}). Exact deduction verified with server.`
        );
      }
    } finally {
      setCheckingGift(false);
    }
  };

  const handleApplyLoyaltyPoints = () => {
    const parsed = Math.max(0, Math.floor(Number(loyaltyInput.trim())));
    if (!parsed) {
      setAppliedLoyaltyPts(0);
      setLoyaltyFeedback('Cleared loyalty redemption.');
      return;
    }
    setAppliedLoyaltyPts(parsed);
    setLoyaltyFeedback('Verifying loyalty balance with server…');
  };

  const selectedPayment =
    PAYMENT_OPTIONS.find((p) => p.id === draft.paymentMethod) ?? PAYMENT_OPTIONS[0];

  const updateField = <K extends keyof CheckoutDraft>(key: K, value: CheckoutDraft[K]) => {
    onChangeDraft({ ...draft, [key]: value });
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (formErrorMessage) setFormErrorMessage(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || summary.enrichedItems.length === 0) return;

    const validationErrors = validateCheckoutDraft(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setFormErrorMessage('Please review the highlighted fields before placing your preview order.');
      const firstKey = Object.keys(validationErrors)[0];
      const targetEl = document.getElementById(`checkout-${firstKey}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetEl.focus({ preventScroll: true });
      }
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFormErrorMessage(null);

    const orderRef = generateOrderReference();
    const quoteParams = {
      items,
      deliveryMethod: draft.deliveryMethod,
      promoCode: appliedPromo?.code,
      giftCardCode: appliedGiftCode || undefined,
      loyaltyPointsToRedeem: appliedLoyaltyPts || 0,
    };

    void (async () => {
      let stockReserved = false;
      try {
        // Step 1: Server-verified pricing quote + atomic stock/gift-card/loyalty reservation
        const verifiedQuote = await reserveOrderStockOnServer(orderRef, quoteParams);
        stockReserved = true;
        setServerQuote(verifiedQuote);

        const orderItems =
          verifiedQuote.items.length > 0
            ? verifiedQuote.items.map((qi) => ({
                productId: qi.productId,
                sku: qi.sku,
                name: qi.name,
                colorId: qi.colorId,
                colorName: qi.colorName,
                size: qi.size as NonNullable<PreviewOrder['items']>[number]['size'],
                unitPriceInr: qi.unitPriceInr,
                quantity: qi.quantity,
                image: qi.image,
                objectPosition: qi.objectPosition,
                filterClass: qi.filterClass,
              }))
            : toOrderItems(summary.enrichedItems);

        let razorpayOrderId: string | undefined;
        let razorpayPaymentId: string | undefined;
        const shouldUseRazorpay =
          Boolean(paymentStatus?.configured) &&
          draft.paymentMethod !== 'cod' &&
          verifiedQuote.payablePaise >= 100;

        // Step 2: Live Razorpay Checkout + server HMAC verification (when configured)
        if (shouldUseRazorpay) {
          const rpOrder = await createRazorpayOrderOnServer(orderRef, quoteParams);
          const rpResp = await openRazorpayCheckoutModal({
            keyId: rpOrder.keyId,
            razorpayOrderId: rpOrder.razorpayOrderId,
            amountPaise: rpOrder.amountPaise,
            orderRef,
            customerName: draft.fullName.trim(),
            customerEmail: draft.email.trim(),
            customerPhone: draft.phone.trim(),
          });
          const verified = await verifyRazorpayPaymentOnServer({
            ...rpResp,
            customerName: draft.fullName.trim(),
            items: orderItems,
          });
          razorpayOrderId = verified.razorpayOrderId;
          razorpayPaymentId = verified.razorpayPaymentId;
        }

        const isGiftSettled =
          Boolean(verifiedQuote.giftCardCode) &&
          verifiedQuote.giftCardAppliedInr >= verifiedQuote.orderTotalInr &&
          verifiedQuote.payablePaise < 100;

        let paymentStatusLabel = 'Demonstration / Unpaid — No Real Payment Processed';
        let orderStatusText = 'Preview Order Recorded';
        let paymentLabel = selectedPayment.label;

        if (razorpayPaymentId) {
          paymentStatusLabel = `Razorpay Verified (${razorpayPaymentId})`;
          orderStatusText = 'Payment Verified · Placed';
          paymentLabel = `${selectedPayment.label} · Razorpay (${razorpayPaymentId})`;
        } else if (isGiftSettled) {
          paymentStatusLabel = 'Gift Card Settled — Zero Balance Due';
          orderStatusText = 'Gift Card Settled · Placed';
          paymentLabel = `Gift Card (${verifiedQuote.giftCardCode})`;
        } else if (draft.paymentMethod === 'cod') {
          paymentStatusLabel = 'Cash on Delivery — Pending Collection';
          orderStatusText = 'COD Order Recorded';
          paymentLabel = 'Cash on Delivery';
        }

        const order: PreviewOrder = {
          orderRef,
          createdAt: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          itemsCount: verifiedQuote.totalUnits,
          totalInr: verifiedQuote.orderTotalInr,
          status: orderStatusText,
          subtotalInr: verifiedQuote.subtotalInr,
          shippingInr: verifiedQuote.shippingInr,
          discountInr: verifiedQuote.discountInr,
          ...(verifiedQuote.promoCode && verifiedQuote.promoDiscountInr > 0
            ? { promoCode: verifiedQuote.promoCode }
            : {}),
          ...(razorpayOrderId ? { razorpayOrderId } : {}),
          ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
          ...(verifiedQuote.giftCardCode && verifiedQuote.giftCardAppliedInr > 0
            ? {
                giftCardCode: verifiedQuote.giftCardCode,
                giftCardAppliedInr: verifiedQuote.giftCardAppliedInr,
              }
            : {}),
          ...(verifiedQuote.loyaltyPointsApplied > 0
            ? {
                loyaltyPointsApplied: verifiedQuote.loyaltyPointsApplied,
                loyaltyDiscountInr: verifiedQuote.loyaltyDiscountInr,
              }
            : {}),
          deliveryMethod: draft.deliveryMethod,
          deliveryLabel: summary.deliveryOption.label,
          deliveryEstimate: summary.deliveryOption.estimate,
          paymentMethod: draft.paymentMethod,
          paymentLabel,
          paymentStatusLabel,
          customerName: draft.fullName.trim(),
          email: draft.email.trim(),
          phone: draft.phone.trim(),
          shippingAddress: {
            line1: draft.line1.trim(),
            line2: draft.line2.trim() || undefined,
            city: draft.city.trim(),
            state: draft.state.trim(),
            postalCode: draft.postalCode.trim(),
            country: draft.country.trim() || 'India',
          },
          items: orderItems,
          notes: draft.notes.trim() || undefined,
        };

        try {
          await onCompleteOrder(order);
        } catch (persistErr) {
          if (razorpayPaymentId) {
            throw new Error(
              `Your Razorpay payment (${razorpayPaymentId}) was verified for order ${orderRef}, but saving to your account hit an issue: ${
                persistErr instanceof Error ? persistErr.message : 'database unavailable'
              }. Please save your payment ID and contact support.`
            );
          }
          throw persistErr;
        }

        if (!razorpayPaymentId) {
          void sendOrderConfirmationEmailClient({
            orderRef: order.orderRef,
            customerName: order.customerName || 'Client',
            totalInr: order.totalInr,
            paymentStatusLabel: order.paymentStatusLabel || 'Order Recorded',
            items: orderItems,
          });
        }
      } catch (err) {
        if (stockReserved && !(err instanceof Error && err.message.includes('Your Razorpay payment ('))) {
          void releaseOrderStockOnServer(orderRef);
        }
        setFormErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to record your order right now. Your shopping bag has been preserved.'
        );
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    })();
  };

  return (
    <div className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Dark Masthead */}
      <section className="bg-[#080808] pt-24 pb-12 text-[#F2F0EB] md:pt-32 md:pb-14">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EB]/14 pb-6">
            <button
              type="button"
              onClick={onBackToBag}
              className="inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Bag</span>
            </button>

          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 flex flex-col justify-between gap-4 md:flex-row md:items-end"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
                Client Checkout
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.8rem,6vw,5.2rem)] font-bold uppercase leading-[0.88] text-[#F2F0EB]">
                Checkout.
              </h1>
            </div>
            <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#B6B0A7]">
              <Lock className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>
                {paymentStatus?.configured
                  ? 'Secure Checkout · Verified Account'
                  : 'Demonstration Flow · Saved to Account'}
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1600px] px-5 py-10 md:px-10 md:py-16 lg:px-12">
        {summary.enrichedItems.length === 0 ? (
          <div className="border-t border-b border-[#111111]/15 py-20 md:py-24">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#595651]">
              Nothing to Checkout
            </p>
            <h2 className="mt-3 max-w-xl font-display text-[clamp(2.4rem,5vw,4rem)] font-bold uppercase leading-[0.9] text-[#111111]">
              Your shopping bag is empty.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#595651]">
              Add one or more pieces from Archive 04 before proceeding to checkout.
            </p>
            <button
              type="button"
              onClick={onContinueShopping}
              className="mt-8 inline-flex h-12 items-center gap-3 bg-[#111111] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
            >
              <span>Explore Collection</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            {/* Payment & Persistence Notice Strip */}
            <div className="mb-10 flex items-start gap-3 border border-[#111111]/18 bg-[#EAE6DE] px-5 py-4 text-xs leading-relaxed text-[#2C2A27]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
              <div>
                {paymentStatus?.configured ? (
                  paymentStatus.mode === 'live' ? (
                    <>
                      <span className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                        Razorpay Live Checkout Active:
                      </span>{' '}
                      Your order is verified server-side, settled via Razorpay, and stored permanently in your VANTA account.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                        Razorpay Test Mode Active:
                      </span>{' '}
                      UPI and card selections open official Razorpay Test Checkout with server-side signature verification and save orders to your VANTA Cloud Firestore account (test credentials only; no real bank charge occurs).
                    </>
                  )
                ) : (
                  <>
                    <span className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                      Account Preview Checkout:
                    </span>{' '}
                    Submitting this form records an unpaid order to your VANTA account in Cloud Firestore. Online payment prompts are disabled until Razorpay credentials are active.
                  </>
                )}
              </div>
            </div>

            {/* Mobile Collapsible Order Summary */}
            <div className="mb-8 border border-[#111111]/16 bg-[#EAE6DE] lg:hidden">
              <button
                type="button"
                onClick={() => setMobileSummaryOpen((prev) => !prev)}
                className="flex w-full items-center justify-between px-5 py-4 text-left"
                aria-expanded={mobileSummaryOpen}
              >
                <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#111111]">
                  <span>Order Summary ({summary.totalUnits})</span>
                  {mobileSummaryOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </div>
                <span className="font-mono-tabular text-sm font-semibold text-[#111111]">
                  {formatInr(summary.grandTotalInr)}
                </span>
              </button>
              {mobileSummaryOpen && (
                <div className="border-t border-[#111111]/12 px-5 py-5">
                  <div className="space-y-3 border-b border-[#111111]/12 pb-4">
                    {summary.enrichedItems.map(({ item, product, color, lineTotalInr }) => (
                      <div key={item.key} className="flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#111111]">
                            {product.name} × {item.quantity}
                          </p>
                          <p className="text-[#595651]">
                            {color.name} · Size {item.size}
                          </p>
                        </div>
                        <span className="font-mono-tabular shrink-0 text-[#111111]">
                          {formatInr(lineTotalInr)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex justify-between text-[#3B3935]">
                      <span>Subtotal</span>
                      <span className="font-mono-tabular text-[#111111]">
                        {formatInr(summary.subtotalInr)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#3B3935]">
                      <span>Shipping ({summary.deliveryOption.label})</span>
                      <span className="font-mono-tabular text-[#111111]">
                        {summary.shippingInr === 0
                          ? 'Complimentary'
                          : formatInr(summary.shippingInr)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14"
            >
              {/* Left Column: Structured 5-Section Form */}
              <div className="space-y-12 lg:col-span-7">
                {formErrorMessage && (
                  <div
                    role="alert"
                    className="border border-[#7A2E2A]/40 bg-[#F8EAE8] px-5 py-3.5 text-xs font-medium text-[#6A2E2A]"
                  >
                    {formErrorMessage}
                  </div>
                )}

                {/* 01 — CONTACT INFORMATION */}
                <motion.fieldset
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                  className="border-t border-[#111111]/18 pt-6"
                >
                  <legend className="pr-4 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[#111111]">
                    01 — Contact Information
                  </legend>

                  <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="checkout-fullName"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        Full Name *
                      </label>
                      <input
                        id="checkout-fullName"
                        type="text"
                        autoComplete="name"
                        value={draft.fullName}
                        onChange={(e) => updateField('fullName', e.target.value)}
                        placeholder="Aarav Mehta"
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'error-fullName' : undefined}
                        className={fieldClass(Boolean(errors.fullName))}
                      />
                      {errors.fullName && (
                        <p id="error-fullName" className="mt-1.5 text-xs text-[#7A2E2A]">
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-email"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        Email Address *
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        autoComplete="email"
                        value={draft.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        placeholder="name@example.com"
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'error-email' : undefined}
                        className={fieldClass(Boolean(errors.email))}
                      />
                      {errors.email && (
                        <p id="error-email" className="mt-1.5 text-xs text-[#7A2E2A]">
                          {errors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        Phone Number *
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        autoComplete="tel"
                        value={draft.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        placeholder="+91 98765 43210"
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? 'error-phone' : undefined}
                        className={fieldClass(Boolean(errors.phone))}
                      />
                      {errors.phone && (
                        <p id="error-phone" className="mt-1.5 text-xs text-[#7A2E2A]">
                          {errors.phone}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.fieldset>

                {/* 02 — DELIVERY ADDRESS */}
                <motion.fieldset
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                  className="border-t border-[#111111]/18 pt-6"
                >
                  <legend className="pr-4 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[#111111]">
                    02 — Delivery Address
                  </legend>

                  {savedAddresses.length > 0 && (
                    <div className="mt-5">
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]">
                        Use a Saved Address
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {savedAddresses.map((addr) => {
                          const matches =
                            draft.line1 === addr.line1 &&
                            draft.postalCode === addr.postalCode;
                          return (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => {
                                onChangeDraft({
                                  ...draft,
                                  fullName: addr.fullName,
                                  phone: addr.phone,
                                  line1: addr.line1,
                                  line2: addr.line2 ?? '',
                                  city: addr.city,
                                  state: addr.state,
                                  postalCode: addr.postalCode,
                                  country: addr.country || 'India',
                                });
                                setErrors({});
                              }}
                              className={`border p-3.5 text-left text-xs transition-colors ${
                                matches
                                  ? 'border-[#111111] bg-[#EAE6DE]'
                                  : 'border-[#111111]/18 hover:border-[#111111]/45'
                              }`}
                            >
                              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#595651]">
                                {addr.label || 'Saved'} {addr.isDefault ? '· Default' : ''}
                              </p>
                              <p className="mt-1 font-medium text-[#111111]">{addr.fullName}</p>
                              <p className="truncate text-[#3B3935]">
                                {addr.line1}, {addr.city} {addr.postalCode}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="checkout-line1"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        Address Line 1 *
                      </label>
                      <input
                        id="checkout-line1"
                        type="text"
                        autoComplete="address-line1"
                        value={draft.line1}
                        onChange={(e) => updateField('line1', e.target.value)}
                        placeholder="House / Flat, Building, Street"
                        aria-invalid={Boolean(errors.line1)}
                        aria-describedby={errors.line1 ? 'error-line1' : undefined}
                        className={fieldClass(Boolean(errors.line1))}
                      />
                      {errors.line1 && (
                        <p id="error-line1" className="mt-1.5 text-xs text-[#7A2E2A]">
                          {errors.line1}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="checkout-line2"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        Apartment, Landmark (Optional)
                      </label>
                      <input
                        id="checkout-line2"
                        type="text"
                        autoComplete="address-line2"
                        value={draft.line2}
                        onChange={(e) => updateField('line2', e.target.value)}
                        placeholder="Floor, Area, Nearby Landmark"
                        className={fieldClass(false)}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-city"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        City *
                      </label>
                      <input
                        id="checkout-city"
                        type="text"
                        autoComplete="address-level2"
                        value={draft.city}
                        onChange={(e) => updateField('city', e.target.value)}
                        placeholder="Mumbai"
                        aria-invalid={Boolean(errors.city)}
                        aria-describedby={errors.city ? 'error-city' : undefined}
                        className={fieldClass(Boolean(errors.city))}
                      />
                      {errors.city && (
                        <p id="error-city" className="mt-1.5 text-xs text-[#7A2E2A]">
                          {errors.city}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-state"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        State / Territory *
                      </label>
                      <select
                        id="checkout-state"
                        value={draft.state}
                        onChange={(e) => updateField('state', e.target.value)}
                        aria-invalid={Boolean(errors.state)}
                        aria-describedby={errors.state ? 'error-state' : undefined}
                        className={`${fieldClass(Boolean(errors.state))} cursor-pointer`}
                      >
                        <option value="">Select state</option>
                        {INDIAN_STATES.map((stateName) => (
                          <option key={stateName} value={stateName}>
                            {stateName}
                          </option>
                        ))}
                      </select>
                      {errors.state && (
                        <p id="error-state" className="mt-1.5 text-xs text-[#7A2E2A]">
                          {errors.state}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-postalCode"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        PIN / Postal Code *
                      </label>
                      <input
                        id="checkout-postalCode"
                        type="text"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        value={draft.postalCode}
                        onChange={(e) => updateField('postalCode', e.target.value)}
                        placeholder="400001"
                        aria-invalid={Boolean(errors.postalCode)}
                        aria-describedby={errors.postalCode ? 'error-postalCode' : undefined}
                        className={`${fieldClass(Boolean(errors.postalCode))} font-mono-tabular`}
                      />
                      {errors.postalCode && (
                        <p id="error-postalCode" className="mt-1.5 text-xs text-[#7A2E2A]">
                          {errors.postalCode}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-country"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        Country / Region
                      </label>
                      <input
                        id="checkout-country"
                        type="text"
                        value={draft.country}
                        readOnly
                        className={`${fieldClass(false)} text-[#595651]`}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="checkout-notes"
                        className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                      >
                        Order Note &amp; Special Instructions (Optional)
                      </label>
                      <textarea
                        id="checkout-notes"
                        rows={3}
                        value={draft.notes}
                        onChange={(e) => updateField('notes', e.target.value)}
                        placeholder="Gate code, bespoke packaging preference, or preferred delivery window"
                        className={`${fieldClass(false)} resize-none py-2`}
                      />
                    </div>
                  </div>
                </motion.fieldset>

                {/* 03 — DELIVERY METHOD */}
                <motion.fieldset
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  className="border-t border-[#111111]/18 pt-6"
                >
                  <legend className="pr-4 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[#111111]">
                    03 — Delivery Method
                  </legend>

                  <div className="mt-6 space-y-3">
                    {DELIVERY_OPTIONS.map((option) => {
                      const active = draft.deliveryMethod === option.id;
                      const isFree =
                        option.freeOverThreshold &&
                        summary.subtotalInr >=
                          (settings?.freeShippingThresholdInr ?? FREE_SHIPPING_THRESHOLD);
                      return (
                        <label
                          key={option.id}
                          className={`flex cursor-pointer items-start justify-between gap-4 border p-4 transition-colors ${
                            active
                              ? 'border-[#111111] bg-[#EAE6DE]'
                              : 'border-[#111111]/18 hover:border-[#111111]/45'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="radio"
                              name="deliveryMethod"
                              value={option.id}
                              checked={active}
                              onChange={() => updateField('deliveryMethod', option.id)}
                              className="mt-1 h-4 w-4 accent-[#111111]"
                            />
                            <div>
                              <p className="text-sm font-semibold text-[#111111]">
                                {option.label}
                              </p>
                              <p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-[#595651]">
                                Estimated: {option.estimate}
                              </p>
                              <p className="mt-1.5 text-xs text-[#3B3935]">
                                {option.description}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-tabular shrink-0 text-sm font-medium text-[#111111]">
                            {isFree ? 'Complimentary' : formatInr(option.baseCostInr)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </motion.fieldset>

                {/* 04 — PAYMENT METHOD */}
                <motion.fieldset
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="border-t border-[#111111]/18 pt-6"
                >
                  <legend className="pr-4 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[#111111]">
                    04 — Payment Method {paymentStatus?.configured ? `(${paymentStatus.mode.toUpperCase()})` : '(Awaiting Keys)'}
                  </legend>

                  <p className="mt-4 text-xs leading-relaxed text-[#595651]">
                    {paymentStatus?.configured
                      ? `Razorpay ${paymentStatus.mode === 'live' ? 'Live' : 'Test'} Mode is active. UPI and card selections launch secure Razorpay Checkout with server-side signature verification.`
                      : 'Select a preferred method for your reservation. Once RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are added on the server, UPI and card selections will automatically launch Razorpay Checkout.'}
                  </p>

                  <div className="mt-5 space-y-3">
                    {PAYMENT_OPTIONS.map((option) => {
                      const active = draft.paymentMethod === option.id;
                      const rpReady = Boolean(paymentStatus?.configured);
                      const badge =
                        option.id === 'cod'
                          ? 'Pay at Delivery'
                          : rpReady
                            ? paymentStatus?.mode === 'live'
                              ? 'Razorpay Live'
                              : 'Razorpay Test'
                            : 'Preview Selection';
                      const subtitle =
                        option.id === 'upi' && rpReady
                          ? 'UPI QR, GPay, PhonePe, Paytm via Razorpay'
                          : option.id === 'card' && rpReady
                            ? 'Visa, Mastercard, RuPay via Razorpay'
                            : option.id === 'cod'
                              ? 'Pay upon courier delivery (no online capture)'
                              : option.subtitle;
                      const note =
                        option.id === 'cod'
                          ? 'Order is recorded to your account immediately; payment is collected at delivery.'
                          : rpReady
                            ? `Launches Razorpay ${paymentStatus?.mode === 'live' ? 'Live' : 'Test'} modal and verifies the payment signature on the server before saving your order.`
                            : option.previewNote;

                      return (
                        <label
                          key={option.id}
                          className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                            active
                              ? 'border-[#111111] bg-[#EAE6DE]'
                              : 'border-[#111111]/18 hover:border-[#111111]/45'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={option.id}
                            checked={active}
                            onChange={() => updateField('paymentMethod', option.id)}
                            className="mt-1 h-4 w-4 accent-[#111111]"
                          />
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[#111111]">
                                {option.label}
                              </span>
                              <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                                {badge}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#3B3935]">{subtitle}</p>
                            {active && (
                              <p className="mt-2 border-t border-[#111111]/10 pt-2 text-[11px] text-[#595651]">
                                {note}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </motion.fieldset>

                {/* 05 — ORDER REVIEW & SUBMIT */}
                <motion.fieldset
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="border-t border-[#111111]/18 pt-6"
                >
                  <legend className="pr-4 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[#111111]">
                    05 — Order Review
                  </legend>

                  <div className="mt-5 divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12">
                    {summary.enrichedItems.map(({ item, product, color, lineTotalInr }) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-4 py-3.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#111111]">
                            {product.name}{' '}
                            <span className="font-mono-tabular text-xs text-[#595651]">
                              × {item.quantity}
                            </span>
                          </p>
                          <p className="text-xs text-[#595651]">
                            {product.sku} · {color.name} · Size {item.size}
                          </p>
                        </div>
                        <span className="font-mono-tabular shrink-0 text-[#111111]">
                          {formatInr(lineTotalInr)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        {draft.paymentMethod === 'cod'
                          ? 'Cash on Delivery Payable Total'
                          : effectivePayable === 0
                            ? 'Gift Card Settled Total'
                            : paymentStatus?.configured
                              ? 'Server-Verified Payable Total'
                              : 'Total Due (Preview)'}
                        {quoteLoading ? ' · Verifying…' : ''}
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#111111]">
                        {formatInr(effectivePayable)}
                      </p>
                      {quoteError && (
                        <p className="mt-1 text-xs text-[#7A2E2A]">{quoteError}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting || quoteLoading}
                      className="inline-flex h-12 w-full items-center justify-center gap-2.5 bg-[#111111] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-[260px]"
                    >
                      <span>
                        {isSubmitting
                          ? 'Processing…'
                          : paymentStatus?.configured && draft.paymentMethod !== 'cod' && effectivePayable >= 1
                            ? `Pay ${formatInr(effectivePayable)}`
                            : draft.paymentMethod === 'cod'
                              ? 'Place COD Order'
                              : 'Place Order'}
                      </span>
                      {!isSubmitting && <ArrowRight className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <p className="mt-3 text-[11px] text-[#595651]">
                    Pricing, inventory availability, promos, gift cards, and loyalty redemptions are verified server-side before order confirmation.
                  </p>
                </motion.fieldset>
              </div>

              {/* Right Column: Sticky Order Summary (Desktop) */}
              <aside className="hidden lg:col-span-5 lg:block">
                <div className="border border-[#111111]/16 bg-[#EAE6DE] p-8 lg:sticky lg:top-28">
                  <div className="flex items-baseline justify-between gap-4 border-b border-[#111111]/14 pb-4">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
                        Order Summary
                      </p>
                      <h2 className="mt-1 font-display text-3xl font-bold uppercase leading-none text-[#111111]">
                        {summary.totalUnits}{' '}
                        {summary.totalUnits === 1 ? 'Piece' : 'Pieces'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={onBackToBag}
                      className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651] underline underline-offset-4 hover:text-[#111111]"
                    >
                      Edit Bag
                    </button>
                  </div>

                  <div className="max-h-[380px] divide-y divide-[#111111]/10 overflow-y-auto py-2">
                    {summary.enrichedItems.map(({ item, product, color, lineTotalInr }) => (
                      <div key={item.key} className="flex gap-4 py-4">
                        <div className="h-22 w-18 shrink-0 overflow-hidden bg-[#DDD9D0]">
                          <EditorialImage
                            src={product.primaryImage}
                            alt={product.name}
                            objectPosition={product.primaryObjectPosition}
                            filterClass={color.filterClass}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="flex flex-1 flex-col justify-between">
                          <div>
                            <p className="text-sm font-semibold leading-snug text-[#111111]">
                              {product.name}
                            </p>
                            <p className="mt-0.5 text-[11px] uppercase tracking-[0.12em] text-[#595651]">
                              {color.name} · Size {item.size}
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono-tabular text-[#595651]">
                              Qty {item.quantity}
                            </span>
                            <span className="font-mono-tabular font-medium text-[#111111]">
                              {formatInr(lineTotalInr)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <dl className="space-y-3 border-t border-[#111111]/14 pt-5 text-sm">
                    <div className="flex justify-between text-[#3B3935]">
                      <dt>Subtotal {serverQuote ? '(Server Verified)' : ''}</dt>
                      <dd className="font-mono-tabular text-[#111111]">
                        {formatInr(effectiveSubtotal)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-[#3B3935]">
                      <dt>{summary.deliveryOption.label}</dt>
                      <dd className="font-mono-tabular text-[#111111]">
                        {effectiveShipping === 0
                          ? 'Complimentary'
                          : formatInr(effectiveShipping)}
                      </dd>
                    </div>
                    {effectiveDiscount > 0 && (
                      <div className="flex justify-between text-[#1F5A34]">
                        <dt>
                          Discount
                          {serverQuote?.promoCode
                            ? ` (${serverQuote.promoCode})`
                            : appliedPromo
                              ? ` (${appliedPromo.code})`
                              : ''}
                        </dt>
                        <dd className="font-mono-tabular">
                          −{formatInr(effectiveDiscount)}
                        </dd>
                      </div>
                    )}
                    {effectiveGiftApplied > 0 && (
                      <div className="flex justify-between text-[#1F5A34]">
                        <dt>Gift Card ({serverQuote?.giftCardCode})</dt>
                        <dd className="font-mono-tabular">
                          −{formatInr(effectiveGiftApplied)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-[#111111]/14 pt-4 text-base font-semibold text-[#111111]">
                      <dt>{effectiveGiftApplied > 0 ? 'Payable Total' : 'Order Total'}</dt>
                      <dd className="font-mono-tabular">
                        {formatInr(effectiveGiftApplied > 0 ? effectivePayable : effectiveOrderTotal)}
                      </dd>
                    </div>
                  </dl>

                  {/* Gift Card Redemption (Server-Verified Hold) */}
                  <div className="mt-5 border-t border-[#111111]/14 pt-4">
                    <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Apply Gift Card
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={giftCodeInput}
                        onChange={(e) => {
                          setGiftCodeInput(e.target.value.toUpperCase());
                          if (giftFeedback) setGiftFeedback(null);
                        }}
                        placeholder="VGC-XXXX-XXXX"
                        className="min-w-0 flex-1 border-b border-[#111111]/30 bg-transparent py-1.5 font-mono-tabular text-xs uppercase outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        disabled={checkingGift}
                        onClick={() => void handleVerifyGiftCard()}
                        className="border border-[#111111]/30 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-50"
                      >
                        {checkingGift ? '…' : 'Apply'}
                      </button>
                    </div>
                    {giftFeedback && (
                      <p className="mt-2 text-[11px] leading-relaxed text-[#3B3935]">
                        {giftFeedback}
                      </p>
                    )}
                  </div>

                  {/* Loyalty Points Redemption */}
                  <div className="mt-4 border-t border-[#111111]/12 pt-4">
                    <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                      Redeem Loyalty Points
                      {serverQuote && serverQuote.loyaltyAvailablePoints > 0
                        ? ` (${serverQuote.loyaltyAvailablePoints} avail.)`
                        : ''}
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="number"
                        min={0}
                        value={loyaltyInput}
                        onChange={(e) => setLoyaltyInput(e.target.value)}
                        placeholder="e.g. 100"
                        className="min-w-0 flex-1 border-b border-[#111111]/30 bg-transparent py-1.5 font-mono-tabular text-xs outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={handleApplyLoyaltyPoints}
                        className="border border-[#111111]/30 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#111111] hover:text-[#F2F0EB]"
                      >
                        Apply
                      </button>
                    </div>
                    {loyaltyFeedback && (
                      <p className="mt-2 text-[11px] leading-relaxed text-[#3B3935]">
                        {loyaltyFeedback}
                      </p>
                    )}
                  </div>

                  <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                    India / INR · Estimated delivery: {summary.deliveryOption.estimate}
                  </p>
                </div>
              </aside>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
