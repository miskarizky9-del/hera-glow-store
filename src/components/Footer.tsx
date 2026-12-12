import React, { useState } from 'react';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import type { StoreSettings } from '../types/store.ts';

interface FooterProps {
  store: StoreSettings;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onSubscribeNewsletter: (email: string) => Promise<void>;
}

export const Footer: React.FC<FooterProps> = ({
  store,
  onNavigate,
  onSubscribeNewsletter,
}) => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await onSubscribeNewsletter(email.trim());
      setEmail('');
      setFeedback('Subscribed. Thank you for joining HERA GLOW.');
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to subscribe.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-[#EFE0E3] bg-[#FAF1F3] text-[#2E2022]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand Summary */}
          <div>
            <p className="font-display text-2xl font-semibold tracking-[0.16em] text-[#2E2022]">
              HERA GLOW
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#6A5759]">
              {store.tagline}
            </p>
            <div className="mt-5 space-y-2 text-xs text-[#5C484A]">
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#9E5A65]" />
                <span>{store.supportEmail}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#9E5A65]" />
                <span>{store.supportPhone}</span>
              </p>
              <p>{store.address}</p>
            </div>
          </div>

          {/* Column 2: Shop & Concerns */}
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2E2022]">Explore</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5C484A]">
              <li>
                <button type="button" onClick={() => onNavigate('shop')} className="hover:text-[#9E5A65]">
                  All Skincare
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('shop', { filter: 'best-sellers' })} className="hover:text-[#9E5A65]">
                  Best Sellers
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('shop', { filter: 'new-arrivals' })} className="hover:text-[#9E5A65]">
                  New Arrivals
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('home', { section: 'skin-concerns' })} className="hover:text-[#9E5A65]">
                  Skin Concerns
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('home', { section: 'journal' })} className="hover:text-[#9E5A65]">
                  Skincare Journal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('track-order')} className="hover:text-[#9E5A65]">
                  Track Your Order
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Policies & Care */}
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2E2022]">Policies & Care</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5C484A]">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#9E5A65]">
                  About HERA GLOW
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#9E5A65]">
                  Contact & FAQ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('legal', { doc: 'shipping' })} className="hover:text-[#9E5A65]">
                  Shipping & Delivery Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('legal', { doc: 'refund' })} className="hover:text-[#9E5A65]">
                  Returns & Refund Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('legal', { doc: 'privacy' })} className="hover:text-[#9E5A65]">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('legal', { doc: 'terms' })} className="hover:text-[#9E5A65]">
                  Terms & Conditions
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Newsletter & Social */}
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2E2022]">The Ritual Letter</h3>
            <p className="mt-3 text-sm text-[#6A5759]">
              Receive barrier guides, clean ingredient notes, and seasonal launches in Sri Lanka.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="h-10 rounded-lg border border-[#E6D2D6] bg-white px-3 text-sm text-[#2E2022] placeholder:text-[#9D878A] focus:border-[#9E5A65] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-lg bg-[#9E5A65] px-4 text-xs font-medium text-white hover:bg-[#8A4A55] disabled:opacity-60"
              >
                {submitting ? 'Subscribing...' : 'Join Newsletter'}
              </button>
              {feedback && <p className="text-xs text-[#4A3538]">{feedback}</p>}
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-medium text-[#5C484A]">
              <a
                href={`https://wa.me/${store.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#9E5A65]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Support
              </a>
              <a
                href={store.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#9E5A65]"
              >
                Instagram
              </a>
              <a
                href={store.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#9E5A65]"
              >
                Facebook
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#EAD8DC] pt-6 text-xs text-[#856E71] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} HERA GLOW Sri Lanka. All prices displayed in LKR.</p>
          <p>Islandwide Delivery across Sri Lanka · Secure LKR Checkout</p>
        </div>
      </div>
    </footer>
  );
};
