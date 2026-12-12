import React, { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Globe,
  Lock,
  Server,
  ShieldCheck,
} from 'lucide-react';

interface DomainHostingPanelProps {
  adminToken: string;
  googleSearchConsoleVerification: string;
}

export const DomainHostingPanel: React.FC<DomainHostingPanelProps> = ({
  adminToken,
  googleSearchConsoleVerification,
}) => {
  const [storefrontDomain, setStorefrontDomain] = useState('glowhera.lk');
  const [ownerSubdomain, setOwnerSubdomain] = useState('owner.glowhera.lk');
  const [hostingTarget, setHostingTarget] = useState('ghs.googlehosted.com');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const cleanDomain = storefrontDomain.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '') || 'glowhera.lk';
  const cleanOwnerDomain = ownerSubdomain.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '') || `owner.${cleanDomain}`;
  const cleanTarget = hostingTarget.trim() || 'ghs.googlehosted.com';
  const ownerSubLabel = cleanOwnerDomain.endsWith(`.${cleanDomain}`)
    ? cleanOwnerDomain.slice(0, -(cleanDomain.length + 1))
    : 'owner';

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const liveOwnerUrl = `${currentOrigin}/owner`;

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Backup export failed.');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `glow-hera-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setBackupMessage(`Downloaded PostgreSQL backup (glow-hera-backup-${dateStr}.json).`);
    } catch (err: unknown) {
      setBackupError(err instanceof Error ? err.message : 'Unable to export backup.');
    } finally {
      setDownloadingBackup(false);
    }
  };

  const dnsRecords = [
    {
      id: 'apex',
      purpose: 'Root Customer Storefront',
      type: 'CNAME / ANAME',
      host: '@',
      value: cleanTarget,
      ttl: 'Auto / 300s',
    },
    {
      id: 'www',
      purpose: 'WWW Customer Storefront',
      type: 'CNAME',
      host: 'www',
      value: cleanTarget,
      ttl: 'Auto / 300s',
    },
    {
      id: 'owner',
      purpose: 'Separate Owner & Domain Website',
      type: 'CNAME',
      host: ownerSubLabel,
      value: cleanTarget,
      ttl: 'Auto / 300s',
    },
    {
      id: 'gsc',
      purpose: 'Google Search Console Verification',
      type: 'TXT',
      host: '@',
      value: googleSearchConsoleVerification?.trim()
        ? `google-site-verification=${googleSearchConsoleVerification.trim()}`
        : 'Add token in Payment, Pixel & Legal Settings tab',
      ttl: 'Auto / 3600s',
    },
  ];

  return (
    <div className="mt-6 space-y-6">
      {/* 1. Separate Website Architecture */}
      <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#9D4E5A]">
              <Globe className="h-4 w-4" />
              <p className="text-xs font-semibold tracking-[0.14em]">SEPARATE OWNER & DOMAIN WEBSITE</p>
            </div>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#2B1E1F]">
              Public Storefront vs. Owner Console Separation
            </h2>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[#5C474A]">
              Customers visiting the main storefront never see store administration links, launch cost sheets, or internal operations. This Owner & Domain Console runs as an isolated portal whenever visited at{' '}
              <code className="rounded bg-[#FAF3F4] px-1.5 py-0.5 font-mono text-[#2B1E1F]">/owner</code> or any{' '}
              <code className="rounded bg-[#FAF3F4] px-1.5 py-0.5 font-mono text-[#2B1E1F]">owner.*</code> /{' '}
              <code className="rounded bg-[#FAF3F4] px-1.5 py-0.5 font-mono text-[#2B1E1F]">admin.*</code> custom subdomain.
            </p>
          </div>
          <a
            href={liveOwnerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-3.5 text-xs font-medium text-[#2B1E1F] hover:border-[#9D4E5A] whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#9D4E5A]" />
            Open /owner URL
          </a>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-4">
            <p className="text-xs font-semibold text-[#2B1E1F]">Public Customer Website</p>
            <p className="mt-1 font-mono text-sm text-[#9D4E5A]">https://{cleanDomain}</p>
            <p className="mt-1.5 text-xs text-[#6B5658]">
              Serves luxury skincare catalog, cart, islandwide LKR checkout, PayHere/Bank/COD, order tracking, and policies only.
            </p>
          </div>
          <div className="rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-4">
            <p className="text-xs font-semibold text-[#2B1E1F]">Owner Backoffice & Domain Website</p>
            <p className="mt-1 font-mono text-sm text-[#9D4E5A]">https://{cleanOwnerDomain}</p>
            <p className="mt-1.5 text-xs text-[#6B5658]">
              Protected by administrator credentials & Google Owner verification. Excluded from{' '}
              <code className="font-mono">robots.txt</code> and <code className="font-mono">sitemap.xml</code>.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Domain & DNS Record Generator */}
      <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
        <div className="flex items-center gap-2 text-[#9D4E5A]">
          <Server className="h-4 w-4" />
          <p className="text-xs font-semibold tracking-[0.14em]">CUSTOM DOMAIN & DNS SETUP</p>
        </div>
        <h2 className="mt-1 font-display text-xl font-semibold text-[#2B1E1F]">
          DNS Records Generator (.lk / .com)
        </h2>
        <p className="mt-1 text-xs text-[#6B5658]">
          Enter your registered domain and Cloud Run / Cloudflare hosting target to generate copy-ready DNS entries.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
          <div>
            <label className="font-medium text-[#4A3437]">Customer Storefront Domain</label>
            <input
              type="text"
              value={storefrontDomain}
              onChange={(e) => setStorefrontDomain(e.target.value)}
              placeholder="glowhera.lk"
              className="mt-1 h-9 w-full rounded-lg border border-[#DEC9CD] px-3 font-mono"
            />
          </div>
          <div>
            <label className="font-medium text-[#4A3437]">Separate Owner Subdomain</label>
            <input
              type="text"
              value={ownerSubdomain}
              onChange={(e) => setOwnerSubdomain(e.target.value)}
              placeholder="owner.glowhera.lk"
              className="mt-1 h-9 w-full rounded-lg border border-[#DEC9CD] px-3 font-mono"
            />
          </div>
          <div>
            <label className="font-medium text-[#4A3437]">Cloud Run / Host Target</label>
            <input
              type="text"
              value={hostingTarget}
              onChange={(e) => setHostingTarget(e.target.value)}
              placeholder="ghs.googlehosted.com"
              className="mt-1 h-9 w-full rounded-lg border border-[#DEC9CD] px-3 font-mono"
            />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBDADF] text-[#7D6366]">
                <th className="py-2 pr-4">Purpose</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Name / Host</th>
                <th className="py-2 pr-4">Target Value</th>
                <th className="py-2">Copy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3E6E9]">
              {dnsRecords.map((rec) => (
                <tr key={rec.id}>
                  <td className="py-2.5 pr-4 font-medium text-[#2B1E1F]">{rec.purpose}</td>
                  <td className="py-2.5 pr-4 font-mono text-[#9D4E5A]">{rec.type}</td>
                  <td className="py-2.5 pr-4 font-mono">{rec.host}</td>
                  <td className="py-2.5 pr-4 font-mono break-all text-[#4A3437]">{rec.value}</td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(rec.id, rec.value)}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[#DEC9CD] px-2.5 text-[11px] font-medium text-[#4A3437] hover:border-[#9D4E5A]"
                    >
                      {copiedKey === rec.id ? (
                        <>
                          <Check className="h-3 w-3 text-[#4F6D4D]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-4 text-xs text-[#4A3437] sm:grid-cols-2">
          <div>
            <p className="flex items-center gap-1.5 font-semibold text-[#2B1E1F]">
              <Lock className="h-3.5 w-3.5 text-[#9D4E5A]" />
              HTTPS / SSL & Cloud Run Deployment Checklist
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-4">
              <li>Publish the app and map both <code className="font-mono">{cleanDomain}</code> and <code className="font-mono">{cleanOwnerDomain}</code> in Google Cloud Run Domain Mappings (or Cloudflare Proxy Full Strict SSL).</li>
              <li>Set <code className="font-mono">APP_URL=https://{cleanDomain}</code> in server environment variables so sitemap and PayHere callbacks use your live domain.</li>
              <li>Whitelist <code className="font-mono">https://{cleanDomain}</code> in your PayHere Live Merchant Portal domain settings.</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-[#2B1E1F]">Want Two Separate Cloud Run Services?</p>
            <p className="mt-2 leading-relaxed">
              Subdomain routing (<code className="font-mono">{cleanOwnerDomain}</code>) already gives you a standalone Owner website backed directly by this Cloud SQL database. If you prefer a completely separate Cloud Run deployment URL for staff, create a second AI Studio project pointing to this same Cloud SQL instance and Firebase project.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Live PostgreSQL Backup Export */}
      <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#9D4E5A]">
              <Database className="h-4 w-4" />
              <p className="text-xs font-semibold tracking-[0.14em]">DATA PORTABILITY & BACKUPS</p>
            </div>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#2B1E1F]">
              Download PostgreSQL Store Backup
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-[#6B5658]">
              Export a complete JSON snapshot of categories, products, variants, orders, payment transaction logs, coupons, shipping rules, reviews, stock history, website settings, and customer directories (password hashes are excluded).
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingBackup}
            onClick={handleDownloadBackup}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#9D4E5A] px-4 text-xs font-medium text-white hover:bg-[#843D49] disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>{downloadingBackup ? 'Exporting Backup...' : 'Download JSON Backup'}</span>
          </button>
        </div>

        {backupMessage && (
          <p className="mt-3 rounded-lg border border-[#D8E2D6] bg-[#F5F9F4] px-3 py-2 text-xs text-[#355033]">
            {backupMessage}
          </p>
        )}
        {backupError && (
          <p className="mt-3 rounded-lg bg-[#FCF0F2] px-3 py-2 text-xs text-[#8F2435]">
            {backupError}
          </p>
        )}
      </div>

      {/* 4. Owner-Only Third-Party Approvals & Launch Cost Breakdown */}
      <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
        <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
          Merchant Approvals & Launch Cost Structure (Owner Reference)
        </h2>
        <p className="mt-1 text-xs text-[#6B5658]">
          Private checklist separating one-time setup requirements from recurring third-party infrastructure and payment gateway fees.
        </p>

        <ul className="mt-4 space-y-2.5 text-xs text-[#4A3437]">
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9D4E5A]" />
            <span>
              <strong>PayHere Sri Lanka (Visa, Mastercard, Amex):</strong> Requires Sri Lankan business registration (BR), bank verification, and live merchant approval before setting <code className="font-mono">PAYHERE_MERCHANT_ID</code>, <code className="font-mono">PAYHERE_MERCHANT_SECRET</code>, and <code className="font-mono">PAYHERE_SANDBOX=false</code>.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9D4E5A]" />
            <span>
              <strong>Koko & Mintpay (BNPL):</strong> Keep disabled until each provider grants written merchant approval and Shariah-compliance verification is logged in Payment Settings.
            </span>
          </li>
        </ul>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBDADF] text-[#7D6366]">
                <th className="py-2 pr-4">Item</th>
                <th className="py-2 pr-4">Billing Type</th>
                <th className="py-2">Notes & Dependency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3E6E9] text-[#4A3437]">
              <tr>
                <td className="py-2.5 pr-4 font-medium">.lk or .com Domain Registration</td>
                <td className="py-2.5 pr-4">Annual Recurring</td>
                <td className="py-2.5">LK Domain Registry (.lk) or standard registrar (.com); verify current annual renewal tariff.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Cloud Hosting & Managed SSL</td>
                <td className="py-2.5 pr-4">Monthly / Usage</td>
                <td className="py-2.5">Google Cloud Run / Vercel with automatic managed TLS certificates.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Managed PostgreSQL (Cloud SQL)</td>
                <td className="py-2.5 pr-4">Monthly / Usage</td>
                <td className="py-2.5">Developer tier scales based on active compute, storage, and automated backups.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">PayHere / Card Gateway Fees</td>
                <td className="py-2.5 pr-4">Setup + Per-Transaction %</td>
                <td className="py-2.5">Verify current Sri Lankan LKR MDR rates for local Visa/Mastercard vs Amex.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Koko / Mintpay Merchant Fees</td>
                <td className="py-2.5 pr-4">Per-Transaction %</td>
                <td className="py-2.5">Agreed directly in your merchant contract upon approval.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Catalogue, Orders & Backups</td>
                <td className="py-2.5 pr-4">Self-Managed (LKR 0)</td>
                <td className="py-2.5">Products, stock, coupons, shipping rules, and JSON backups are self-managed inside this Owner Website.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
