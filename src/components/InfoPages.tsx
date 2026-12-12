import React from 'react';
import { AlertCircle, Mail, MessageCircle, Phone } from 'lucide-react';
import type { LegalSettings, StoreSettings } from '../types/store.ts';

interface AboutPageProps {
  store: StoreSettings;
  onShopNow: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ store: _store, onShopNow }) => (
  <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
    <p className="text-xs font-medium tracking-[0.18em] text-[#9E5A65]">OUR STORY</p>
    <h1 className="mt-2 font-display text-4xl font-semibold text-[#2E2022] sm:text-5xl">
      Born in Sri Lanka for Thoughtful Daily Skin Rituals
    </h1>
    <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <img
          src="/src/assets/images/story_botanical_ritual_1796983619725.jpg"
          alt="HERA GLOW botanical skincare ritual"
          referrerPolicy="no-referrer"
          className="aspect-[3/4] w-full rounded-2xl border border-[#EFE0E3] object-cover"
        />
      </div>
      <div className="space-y-4 text-base leading-relaxed text-[#4A3538] lg:col-span-7">
        <p>
          HERA GLOW was created with a clear promise: luxury skincare should feel calm, feminine, and completely honest about what is inside every bottle.
        </p>
        <p>
          Instead of vague claims or miracle promises, every product page explains each active ingredient’s real function, complete INCI disclosure, realistic expectations, and Sri Lankan climate storage care.
        </p>
        <p>
          Please note: The initial catalogue currently displayed serves as HERA GLOW’s demonstration collection until the business owner uploads final commercial SKUs through the Owner Portal.
        </p>
        <button
          type="button"
          onClick={onShopNow}
          className="mt-4 h-11 rounded-lg bg-[#9E5A65] px-6 text-sm font-medium text-white hover:bg-[#8A4A55]"
        >
          Explore Formulations
        </button>
      </div>
    </div>
  </section>
);

export const ContactPage: React.FC<{ store: StoreSettings }> = ({ store }) => (
  <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <p className="text-xs font-medium tracking-[0.18em] text-[#9E5A65]">CUSTOMER CARE</p>
    <h1 className="mt-2 font-display text-4xl font-semibold text-[#2E2022]">Contact HERA GLOW</h1>
    <p className="mt-2 text-sm text-[#6A5759]">
      Need help choosing a routine or checking an islandwide order? Reach our Sri Lanka support desk directly.
    </p>

    <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
      <div className="rounded-2xl border border-[#EFE0E3] bg-[#FFFDFC] p-6">
        <Mail className="h-5 w-5 text-[#9E5A65]" />
        <h2 className="mt-3 font-display text-xl font-semibold">Email Support</h2>
        <p className="mt-1 text-sm text-[#6A5759]">{store.supportEmail}</p>
      </div>
      <div className="rounded-2xl border border-[#EFE0E3] bg-[#FFFDFC] p-6">
        <Phone className="h-5 w-5 text-[#9E5A65]" />
        <h2 className="mt-3 font-display text-xl font-semibold">Telephone</h2>
        <p className="mt-1 text-sm text-[#6A5759]">{store.supportPhone}</p>
      </div>
      <div className="rounded-2xl border border-[#EFE0E3] bg-[#FFFDFC] p-6">
        <MessageCircle className="h-5 w-5 text-[#9E5A65]" />
        <h2 className="mt-3 font-display text-xl font-semibold">WhatsApp Care</h2>
        <a
          href={`https://wa.me/${store.whatsappNumber}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block text-sm font-medium text-[#9E5A65] hover:underline"
        >
          Message on WhatsApp
        </a>
      </div>
    </div>
  </section>
);

export const LegalPage: React.FC<{
  docKey: string;
  legal: LegalSettings;
}> = ({ docKey, legal }) => {
  const map: Record<string, { title: string; body: string }> = {
    privacy: { title: 'Privacy Policy', body: legal.privacyPolicy },
    terms: { title: 'Terms & Conditions', body: legal.termsAndConditions },
    shipping: { title: 'Shipping & Delivery Policy', body: legal.shippingPolicy },
    refund: { title: 'Returns & Refund Policy', body: legal.refundPolicy },
    cookies: { title: 'Cookie Policy', body: legal.cookiePolicy },
    payment: { title: 'Payment & Shariah-Conscious Policy', body: legal.paymentPolicy },
  };
  const doc = map[docKey] ?? map['privacy'];

  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">POLICY DOCUMENT</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-[#2B1E1F] sm:text-4xl">
        {doc.title}
      </h1>
      <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#EBDADF] bg-[#FAF3F4] p-4 text-xs text-[#6B5658]">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#9D4E5A]" />
        <span>{legal.reviewNotice}</span>
      </div>
      <div className="mt-6 rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#3D2C2E] whitespace-pre-line">
        {doc.body}
      </div>
    </section>
  );
};
