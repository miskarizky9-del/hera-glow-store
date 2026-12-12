import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Landmark,
  Lock,
  ShieldCheck,
  Truck,
  Upload,
} from 'lucide-react';
import { SRI_LANKA_DISTRICTS, formatLkr } from '../lib/constants.ts';
import type {
  CartItem,
  GatewayStatus,
  PaymentSettings,
  ShippingRule,
  StoreSettings,
  UserSession,
} from '../types/store.ts';

interface CheckoutPageProps {
  items: CartItem[];
  store: StoreSettings;
  paymentSettings: PaymentSettings;
  gatewayStatus: GatewayStatus;
  shippingRules: ShippingRule[];
  user: UserSession | null;
  onClearCart: () => void;
  onNavigate: (view: string) => void;
  onAddPaymentInfoTracked: (method: string, totalLkr: number) => void;
  onConfirmedPurchaseTracked: (orderNumber: string, totalLkr: number, paymentStatus: string) => void;
}

interface PlacedOrderResult {
  order: {
    id: number;
    orderNumber: string;
    customerEmail: string;
    customerName: string;
    subtotalLkr: number;
    discountLkr: number;
    shippingFeeLkr: number;
    totalLkr: number;
    paymentMethod: string;
    paymentStatus: string;
    orderStatus: string;
    district: string;
    city: string;
  };
  transactionRef: string;
  cardGatewayPayload?: {
    mode: 'payhere_hosted' | 'credentials_required';
    actionUrl?: string;
    fields?: Record<string, string>;
    sandboxAvailable?: boolean;
    message?: string;
  } | null;
  bankDetails?: PaymentSettings['bankTransfer'] | null;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  items,
  store,
  paymentSettings,
  gatewayStatus,
  shippingRules,
  user,
  onClearCart,
  onNavigate,
  onAddPaymentInfoTracked,
  onConfirmedPurchaseTracked,
}) => {
  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [district, setDistrict] = useState<string>('Colombo');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountLkr: number; description?: string } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'card' | 'bank_transfer' | 'cod' | 'koko' | 'mintpay'>(() => {
    if (paymentSettings.card.enabled) return 'card';
    if (paymentSettings.bankTransfer.enabled) return 'bank_transfer';
    return 'cod';
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrderResult | null>(null);

  // Bank Transfer receipt upload state
  const [transferRef, setTransferRef] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [receiptSubmitting, setReceiptSubmitting] = useState(false);
  const [receiptMessage, setReceiptMessage] = useState<string | null>(null);

  // Sandbox outcome tester state
  const [sandboxTesting, setSandboxTesting] = useState(false);
  const payhereFormRef = useRef<HTMLFormElement | null>(null);

  // Load saved default address if signed in
  useEffect(() => {
    if (!user?.token) return;
    fetch('/api/addresses', {
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const def = data?.addresses?.[0];
        if (def) {
          setCustomerName((prev) => prev || def.recipientName);
          setCustomerPhone((prev) => prev || def.phone);
          setDeliveryAddress((prev) => prev || [def.addressLine1, def.addressLine2].filter(Boolean).join(', '));
          setDistrict(def.district || 'Colombo');
          setCity((prev) => prev || def.city);
          setPostalCode((prev) => prev || def.postalCode || '');
        }
      })
      .catch(() => {});
  }, [user]);

  const subtotalLkr = items.reduce((sum, i) => sum + i.unitPriceLkr * i.quantity, 0);
  const discountLkr = appliedCoupon?.discountLkr ?? 0;
  const eligibleSubtotal = Math.max(0, subtotalLkr - discountLkr);

  const matchedZone = useMemo(() => {
    return (
      shippingRules.find((r) => r.districts.includes(district)) ??
      shippingRules[shippingRules.length - 1]
    );
  }, [shippingRules, district]);

  const qualifiesFreeDelivery = eligibleSubtotal >= store.freeDeliveryThresholdLkr;
  const shippingFeeLkr = qualifiesFreeDelivery ? 0 : matchedZone?.feeLkr ?? 550;
  const codFeeLkr = paymentMethod === 'cod' ? Number(paymentSettings.cod.feeLkr || 0) : 0;
  const totalLkr = eligibleSubtotal + shippingFeeLkr + codFeeLkr;

  const handleApplyCoupon = async () => {
    setCouponError(null);
    if (!couponInput.trim()) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotalLkr }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid promo code.');
      setAppliedCoupon({ code: data.code, discountLkr: data.discountLkr, description: data.description });
    } catch (err: unknown) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Coupon invalid.');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    onAddPaymentInfoTracked(paymentMethod, totalLkr);

    try {
      const res = await fetch('/api/checkout/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.token ? { Authorization: `Bearer ${user.token}` } : {}),
        },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          deliveryAddress,
          district,
          city,
          postalCode,
          deliveryInstructions,
          couponCode: appliedCoupon?.code ?? '',
          paymentMethod,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not place order.');

      setPlacedOrder(data);
      onClearCart();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceiptFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      setReceiptMessage('Please choose an image smaller than 1.8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitBankReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placedOrder) return;
    setReceiptSubmitting(true);
    setReceiptMessage(null);
    try {
      const res = await fetch('/api/payments/bank-transfer/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: placedOrder.order.orderNumber,
          customerEmail: placedOrder.order.customerEmail,
          transferReference: transferRef,
          receiptImageData: receiptDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setReceiptMessage(data.message);
    } catch (err: unknown) {
      setReceiptMessage(err instanceof Error ? err.message : 'Could not upload receipt.');
    } finally {
      setReceiptSubmitting(false);
    }
  };

  const handleSandboxOutcome = async (outcome: 'success' | 'failed' | 'cancelled') => {
    if (!placedOrder) return;
    setSandboxTesting(true);
    try {
      const res = await fetch('/api/payments/sandbox/outcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: placedOrder.order.orderNumber,
          customerEmail: placedOrder.order.customerEmail,
          outcome,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sandbox update failed.');
      setPlacedOrder((prev) =>
        prev
          ? {
              ...prev,
              order: {
                ...prev.order,
                paymentStatus: data.paymentStatus,
                orderStatus: data.orderStatus,
              },
            }
          : null,
      );
      if (data.paymentStatus === 'paid') {
        onConfirmedPurchaseTracked(
          placedOrder.order.orderNumber,
          placedOrder.order.totalLkr,
          data.paymentStatus,
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sandbox error');
    } finally {
      setSandboxTesting(false);
    }
  };

  if (placedOrder) {
    const { order, cardGatewayPayload, bankDetails } = placedOrder;
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-7 w-7 shrink-0 text-[#4F6D4D]" />
            <div>
              <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">ORDER RECORDED</p>
              <h1 className="mt-1 font-display text-3xl font-semibold text-[#2B1E1F]">
                Order #{order.orderNumber}
              </h1>
              <p className="mt-1 text-sm text-[#5C474A]">
                Status: <strong>{order.orderStatus}</strong> · Payment Status:{' '}
                <strong className="uppercase">{order.paymentStatus.replace('_', ' ')}</strong>
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl bg-[#FAF3F4] p-4 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-[#7D6366]">Subtotal</p>
              <p className="font-mono font-medium tabular-nums">{formatLkr(order.subtotalLkr)}</p>
            </div>
            <div>
              <p className="text-xs text-[#7D6366]">Discount</p>
              <p className="font-mono font-medium tabular-nums">-{formatLkr(order.discountLkr)}</p>
            </div>
            <div>
              <p className="text-xs text-[#7D6366]">Delivery ({order.district})</p>
              <p className="font-mono font-medium tabular-nums">
                {order.shippingFeeLkr === 0 ? 'FREE' : formatLkr(order.shippingFeeLkr)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#7D6366]">Total</p>
              <p className="font-mono text-base font-semibold tabular-nums text-[#9D4E5A]">
                {formatLkr(order.totalLkr)}
              </p>
            </div>
          </div>

          {/* Card Payment Gateway Handoff */}
          {order.paymentMethod === 'card' && order.paymentStatus !== 'paid' && cardGatewayPayload && (
            <div className="mt-6 rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-5">
              {cardGatewayPayload.mode === 'payhere_hosted' && cardGatewayPayload.actionUrl && cardGatewayPayload.fields ? (
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
                    Complete Card Payment via PayHere Sri Lanka
                  </h2>
                  <p className="mt-1 text-sm text-[#5C474A]">
                    Supports Visa, Mastercard, and American Express through PayHere’s PCI-DSS hosted checkout. HERA GLOW never stores card details.
                  </p>
                  <form ref={payhereFormRef} method="post" action={cardGatewayPayload.actionUrl} className="mt-4">
                    {Object.entries(cardGatewayPayload.fields).map(([k, v]) => (
                      <input key={k} type="hidden" name={k} value={v} />
                    ))}
                    <button
                      type="submit"
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#9D4E5A] px-6 text-sm font-medium text-white hover:bg-[#843D49]"
                    >
                      <Lock className="h-4 w-4" />
                      <span>Proceed to PayHere Hosted Checkout</span>
                    </button>
                  </form>
                </div>
              ) : (
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
                    PayHere Merchant Credentials Pending
                  </h2>
                  <p className="mt-1 text-sm text-[#5C474A]">{cardGatewayPayload.message}</p>
                  {cardGatewayPayload.sandboxAvailable && (
                    <div className="mt-4 border-t border-[#EBDADF] pt-4">
                      <p className="text-xs font-semibold text-[#8C5961]">
                        Sandbox Test Controls (Not a live Visa/Mastercard/Amex charge)
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={sandboxTesting}
                          onClick={() => handleSandboxOutcome('success')}
                          className="h-9 rounded-lg bg-[#4F6D4D] px-4 text-xs font-medium text-white hover:opacity-90"
                        >
                          Test Sandbox Payment Success
                        </button>
                        <button
                          type="button"
                          disabled={sandboxTesting}
                          onClick={() => handleSandboxOutcome('failed')}
                          className="h-9 rounded-lg bg-[#9E2A3B] px-4 text-xs font-medium text-white hover:opacity-90"
                        >
                          Test Sandbox Failure
                        </button>
                        <button
                          type="button"
                          disabled={sandboxTesting}
                          onClick={() => handleSandboxOutcome('cancelled')}
                          className="h-9 rounded-lg border border-[#DEC9CD] bg-white px-4 text-xs font-medium text-[#4A3437]"
                        >
                          Test Sandbox Cancellation
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Bank Transfer Details & Slip Upload */}
          {order.paymentMethod === 'bank_transfer' && bankDetails && (
            <div className="mt-6 rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-5">
              <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
                Bank Transfer Instructions (Awaiting Verification)
              </h2>
              <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-[#7D6366]">Bank</dt><dd className="font-medium">{bankDetails.bankName}</dd></div>
                <div><dt className="text-xs text-[#7D6366]">Account Holder</dt><dd className="font-medium">{bankDetails.accountHolder}</dd></div>
                <div><dt className="text-xs text-[#7D6366]">Account Number</dt><dd className="font-mono font-semibold">{bankDetails.accountNumber}</dd></div>
                <div><dt className="text-xs text-[#7D6366]">Branch</dt><dd className="font-medium">{bankDetails.branch}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-[#5C474A]">{bankDetails.instructions}</p>

              <form onSubmit={handleSubmitBankReceipt} className="mt-5 space-y-3 border-t border-[#EBDADF] pt-4">
                <div>
                  <label className="block text-xs font-medium text-[#4A3437]">
                    Bank Transfer Reference Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={transferRef}
                    onChange={(e) => setTransferRef(e.target.value)}
                    placeholder={`e.g. ${order.orderNumber} / FT-98231`}
                    className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3437]">
                    Upload Transfer Receipt (JPEG / PNG / WEBP, max 1.8 MB)
                  </label>
                  <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#CBB0B5] bg-white px-4 py-2.5 text-xs text-[#5C474A] hover:border-[#9D4E5A]">
                    <Upload className="h-4 w-4 text-[#9D4E5A]" />
                    <span>{receiptDataUrl ? 'Receipt image attached' : 'Select slip image'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleReceiptFile} className="hidden" />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={receiptSubmitting}
                  className="h-10 rounded-lg bg-[#9D4E5A] px-5 text-xs font-medium text-white hover:bg-[#843D49]"
                >
                  {receiptSubmitting ? 'Submitting...' : 'Submit Transfer Confirmation'}
                </button>
                {receiptMessage && (
                  <p className="text-xs font-medium text-[#4A3437]">{receiptMessage}</p>
                )}
              </form>
            </div>
          )}

          {order.paymentMethod === 'cod' && (
            <div className="mt-6 rounded-xl border border-[#EBDADF] bg-[#FAF3F4] p-4 text-sm text-[#4A3437]">
              Your Cash on Delivery order is confirmed for processing. Please keep{' '}
              <strong className="font-mono">{formatLkr(order.totalLkr)}</strong> ready when our courier arrives in {order.city}, {order.district}.
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('track-order')}
              className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-5 text-xs font-medium text-[#2B1E1F] hover:border-[#9D4E5A]"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="h-10 rounded-lg bg-[#2B1E1F] px-5 text-xs font-medium text-white hover:bg-[#422F31]"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#2B1E1F]">Your Bag Is Empty</h1>
        <p className="mt-2 text-sm text-[#6B5658]">Add skincare formulations before checking out.</p>
        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className="mt-6 h-11 rounded-lg bg-[#9D4E5A] px-6 text-sm font-medium text-white hover:bg-[#843D49]"
        >
          Browse Skincare
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#EBDADF] pb-5">
        <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">SECURE CHECKOUT · LKR</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[#2B1E1F]">
          Delivery & Payment
        </h1>
      </div>

      {error && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#E5B8BF] bg-[#FCF0F2] p-4 text-sm text-[#8F2435]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Customer & Sri Lankan Delivery Form */}
        <div className="space-y-8 lg:col-span-7">
          <div className="rounded-2xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
              1. Contact & Sri Lankan Delivery Address
            </h2>
            <p className="mt-1 text-xs text-[#7D6366]">
              {user ? `Signed in as ${user.email}` : 'Checking out as Guest — no account required.'}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4A3437]">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Email Address *</label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Sri Lankan Mobile Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="077 123 4567"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4A3437]">Street Address *</label>
                <input
                  type="text"
                  required
                  placeholder="House / Apartment No, Street, Road"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3437]">District *</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                >
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3437]">City / Town *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dehiwala, Kandy, Galle"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Postal Code</label>
                <input
                  type="text"
                  placeholder="e.g. 00300"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Estimated Delivery</label>
                <div className="mt-1 flex h-11 items-center gap-2 rounded-lg border border-[#EFE0E3] bg-[#FAF3F4] px-3 text-xs text-[#5C474A]">
                  <Truck className="h-4 w-4 text-[#9D4E5A]" />
                  <span>{matchedZone?.estimatedDays ?? '2–4 Business Days'}</span>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4A3437]">Delivery Instructions (Optional)</label>
                <input
                  type="text"
                  placeholder="Landmark, gate code, or preferred courier window"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 2. Payment Method Selection */}
          <div className="rounded-2xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
              2. Payment Method
            </h2>
            <p className="mt-1 text-xs text-[#7D6366]">
              Card numbers and CVVs are never collected or stored by HERA GLOW.
            </p>

            <div className="mt-5 space-y-3">
              {/* Card Payment */}
              {paymentSettings.card.enabled && (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                    paymentMethod === 'card'
                      ? 'border-[#9D4E5A] bg-[#FCF4F5]'
                      : 'border-[#EBDADF] bg-white hover:border-[#C9A7AE]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'card'}
                    onChange={() => setPaymentMethod('card')}
                    className="mt-1 accent-[#9D4E5A]"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#2B1E1F]">
                        <CreditCard className="h-4 w-4 text-[#9D4E5A]" />
                        {paymentSettings.card.label}
                      </span>
                      <span className="font-mono text-[11px] text-[#7D6366]">
                        VISA · MASTERCARD · AMEX
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5C474A]">
                      {gatewayStatus.payhereConfigured
                        ? 'Redirects securely to PayHere Sri Lanka hosted checkout.'
                        : 'PayHere gateway integration ready (sandbox test mode available until live merchant keys are added).'}
                    </p>
                  </div>
                </label>
              )}

              {/* Bank Transfer */}
              {paymentSettings.bankTransfer.enabled && (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                    paymentMethod === 'bank_transfer'
                      ? 'border-[#9D4E5A] bg-[#FCF4F5]'
                      : 'border-[#EBDADF] bg-white hover:border-[#C9A7AE]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'bank_transfer'}
                    onChange={() => setPaymentMethod('bank_transfer')}
                    className="mt-1 accent-[#9D4E5A]"
                  />
                  <div className="flex-1">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#2B1E1F]">
                      <Landmark className="h-4 w-4 text-[#9D4E5A]" />
                      {paymentSettings.bankTransfer.label}
                    </span>
                    <p className="mt-1 text-xs text-[#5C474A]">
                      Transfer to our Sri Lankan bank account and upload your slip on the next step. Orders stay Payment Pending until verified.
                    </p>
                  </div>
                </label>
              )}

              {/* Cash on Delivery */}
              {paymentSettings.cod.enabled && (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                    paymentMethod === 'cod'
                      ? 'border-[#9D4E5A] bg-[#FCF4F5]'
                      : 'border-[#EBDADF] bg-white hover:border-[#C9A7AE]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 accent-[#9D4E5A]"
                  />
                  <div className="flex-1">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#2B1E1F]">
                      <Truck className="h-4 w-4 text-[#9D4E5A]" />
                      {paymentSettings.cod.label}
                    </span>
                    <p className="mt-1 text-xs text-[#5C474A]">
                      {paymentSettings.cod.instructions} (Up to {formatLkr(paymentSettings.cod.maxOrderLkr)})
                    </p>
                  </div>
                </label>
              )}

              {/* Koko (Only active if merchantApproved & credentials configured) */}
              {paymentSettings.koko.enabled && (
                <label
                  className={`flex items-start gap-3 rounded-xl border p-4 ${
                    paymentSettings.koko.merchantApproved && gatewayStatus.kokoConfigured
                      ? 'cursor-pointer border-[#EBDADF]'
                      : 'cursor-not-allowed border-[#EFE0E3] bg-[#FAF7F8] opacity-70'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    disabled={!paymentSettings.koko.merchantApproved || !gatewayStatus.kokoConfigured}
                    checked={paymentMethod === 'koko'}
                    onChange={() => setPaymentMethod('koko')}
                    className="mt-1 accent-[#9D4E5A]"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-[#2B1E1F]">{paymentSettings.koko.label}</span>
                    <p className="mt-1 text-xs text-[#5C474A]">
                      {paymentSettings.koko.merchantApproved && gatewayStatus.kokoConfigured
                        ? paymentSettings.koko.instalmentTerms
                        : 'Pending merchant approval and server configuration.'}
                    </p>
                    {paymentSettings.koko.shariahComplianceVerified ? (
                      <p className="mt-1 text-[11px] text-[#4F6D4D]">
                        Shariah compliance review recorded by store owner.
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-[#7D6366]">
                        {paymentSettings.koko.shariahPolicyNotice}
                      </p>
                    )}
                  </div>
                </label>
              )}

              {/* Mintpay (Only active if merchantApproved & credentials configured) */}
              {paymentSettings.mintpay.enabled && (
                <label
                  className={`flex items-start gap-3 rounded-xl border p-4 ${
                    paymentSettings.mintpay.merchantApproved && gatewayStatus.mintpayConfigured
                      ? 'cursor-pointer border-[#EBDADF]'
                      : 'cursor-not-allowed border-[#EFE0E3] bg-[#FAF7F8] opacity-70'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    disabled={!paymentSettings.mintpay.merchantApproved || !gatewayStatus.mintpayConfigured}
                    checked={paymentMethod === 'mintpay'}
                    onChange={() => setPaymentMethod('mintpay')}
                    className="mt-1 accent-[#9D4E5A]"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-[#2B1E1F]">{paymentSettings.mintpay.label}</span>
                    <p className="mt-1 text-xs text-[#5C474A]">
                      {paymentSettings.mintpay.merchantApproved && gatewayStatus.mintpayConfigured
                        ? paymentSettings.mintpay.instalmentTerms
                        : 'Pending merchant approval and server configuration.'}
                    </p>
                    {!paymentSettings.mintpay.shariahComplianceVerified && (
                      <p className="mt-1 text-[11px] text-[#7D6366]">
                        {paymentSettings.mintpay.shariahPolicyNotice}
                      </p>
                    )}
                  </div>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Order Summary</h2>
            <ul className="mt-4 divide-y divide-[#F3E6E9] text-sm">
              {items.map((item) => (
                <li key={item.variantId} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-[#2B1E1F]">{item.name}</p>
                    <p className="text-xs text-[#7D6366]">
                      {item.sizeLabel} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[#2B1E1F]">
                    {formatLkr(item.unitPriceLkr * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Promo Code */}
            <div className="mt-4 border-t border-[#F3E6E9] pt-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (e.g. GLOW10)"
                  className="h-10 flex-1 rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-xs uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="h-10 rounded-lg border border-[#9D4E5A] px-4 text-xs font-medium text-[#9D4E5A] hover:bg-[#FCF4F5]"
                >
                  Apply
                </button>
              </div>
              {couponError && <p className="mt-1.5 text-xs text-[#9E2A3B]">{couponError}</p>}
              {appliedCoupon && (
                <p className="mt-1.5 text-xs text-[#4F6D4D]">
                  Applied {appliedCoupon.code} (-{formatLkr(appliedCoupon.discountLkr)})
                </p>
              )}
            </div>

            {/* Totals */}
            <dl className="mt-5 space-y-2.5 border-t border-[#EBDADF] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#6B5658]">Subtotal</dt>
                <dd className="font-mono tabular-nums">{formatLkr(subtotalLkr)}</dd>
              </div>
              {discountLkr > 0 && (
                <div className="flex justify-between text-[#4F6D4D]">
                  <dt>Discount</dt>
                  <dd className="font-mono tabular-nums">-{formatLkr(discountLkr)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#6B5658]">
                  Delivery ({district} · {matchedZone?.zoneName ?? 'Islandwide'})
                </dt>
                <dd className="font-mono tabular-nums">
                  {qualifiesFreeDelivery ? 'FREE' : formatLkr(shippingFeeLkr)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#EBDADF] pt-3 text-base font-semibold">
                <dt>Total Payable</dt>
                <dd className="font-mono text-lg tabular-nums text-[#9D4E5A]">
                  {formatLkr(totalLkr)}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#9D4E5A] text-sm font-medium text-white hover:bg-[#843D49] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{submitting ? 'Confirming Order...' : `Place Order · ${formatLkr(totalLkr)}`}</span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
