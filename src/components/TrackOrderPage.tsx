import React, { useState } from 'react';
import { PackageCheck, Search, Truck } from 'lucide-react';
import { formatLkr } from '../lib/constants.ts';

interface TrackedOrder {
  order: {
    orderNumber: string;
    orderStatus: string;
    paymentStatus: string;
    paymentMethod: string;
    district: string;
    city: string;
    subtotalLkr: number;
    discountLkr: number;
    shippingFeeLkr: number;
    totalLkr: number;
    trackingReference: string | null;
    courierName: string | null;
    createdAt: string;
    updatedAt: string;
  };
  items: { productName: string; variantLabel: string; quantity: number; lineTotalLkr: number }[];
}

export const TrackOrderPage: React.FC = () => {
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedOrder | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber.trim())}&contact=${encodeURIComponent(contact.trim())}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found.');
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to look up order.');
    } finally {
      setLoading(false);
    }
  };

  const progressSteps = [
    'Pending',
    'Payment Confirmed',
    'Processing',
    'Packed',
    'Dispatched',
    'Out for Delivery',
    'Delivered',
  ];

  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">ISLANDWIDE DISPATCH</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#2B1E1F] sm:text-4xl">
          Track Your HERA GLOW Order
        </h1>
        <p className="mt-2 text-sm text-[#5C474A]">
          Enter your Order Number along with the email address or Sri Lankan phone number used at checkout.
        </p>
      </div>

      <form onSubmit={handleLookup} className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-[#EBDADF] bg-white p-6 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-[#4A3437]">Order Number *</label>
          <input
            type="text"
            required
            placeholder="GH-XXXXX-XXXX"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 font-mono text-sm uppercase"
          />
        </div>
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-[#4A3437]">Email or Phone *</label>
          <input
            type="text"
            required
            placeholder="you@example.com or 077..."
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3 text-sm"
          />
        </div>
        <div className="flex items-end sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-[#9D4E5A] px-4 text-xs font-medium text-white hover:bg-[#843D49]"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{loading ? '...' : 'Track'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-5 rounded-xl border border-[#E5B8BF] bg-[#FCF0F2] p-4 text-sm text-[#8F2435]">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-8 rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F1E3E6] pb-4">
            <div>
              <p className="font-mono text-sm font-semibold text-[#2B1E1F]">
                Order #{result.order.orderNumber}
              </p>
              <p className="text-xs text-[#7D6366]">
                Destination: {result.order.city}, {result.order.district} · Placed{' '}
                {new Date(result.order.createdAt).toLocaleDateString('en-LK')}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-[#9D4E5A]">{result.order.orderStatus}</p>
              <p className="text-xs uppercase text-[#6B5658]">
                Payment: {result.order.paymentStatus.replace('_', ' ')}
              </p>
            </div>
          </div>

          {result.order.trackingReference && (
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#FAF3F4] p-4 text-sm">
              <Truck className="h-5 w-5 text-[#9D4E5A]" />
              <div>
                <p className="font-medium text-[#2B1E1F]">
                  Courier: {result.order.courierName || 'Sri Lanka Express Courier'}
                </p>
                <p className="font-mono text-xs text-[#5C474A]">
                  Tracking Reference: {result.order.trackingReference}
                </p>
              </div>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {progressSteps.map((step) => {
              const active = result.order.orderStatus === step;
              return (
                <div
                  key={step}
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    active
                      ? 'border-[#9D4E5A] bg-[#FCF4F5] font-semibold text-[#9D4E5A]'
                      : 'border-[#F1E3E6] text-[#8A7073]'
                  }`}
                >
                  {step}
                </div>
              );
            })}
          </div>

          <ul className="mt-6 divide-y divide-[#F1E3E6] text-sm">
            {result.items.map((item, idx) => (
              <li key={idx} className="flex items-center justify-between py-2.5">
                <span>
                  {item.productName} ({item.variantLabel}) × {item.quantity}
                </span>
                <span className="font-mono tabular-nums">{formatLkr(item.lineTotalLkr)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between border-t border-[#EBDADF] pt-4 text-sm font-semibold">
            <span className="flex items-center gap-1.5 text-[#4F6D4D]">
              <PackageCheck className="h-4 w-4" />
              Total ({result.order.paymentMethod.replace('_', ' ')})
            </span>
            <span className="font-mono text-base tabular-nums">{formatLkr(result.order.totalLkr)}</span>
          </div>
        </div>
      )}
    </section>
  );
};
