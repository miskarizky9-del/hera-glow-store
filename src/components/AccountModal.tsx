import React, { useEffect, useState } from 'react';
import { LogOut, MapPin, Package, Plus, Trash2, User, X } from 'lucide-react';
import { SRI_LANKA_DISTRICTS, formatLkr } from '../lib/constants.ts';
import { logOutFirebase, signInWithGoogle } from '../lib/firebase.ts';
import type { UserSession } from '../types/store.ts';

interface AccountModalProps {
  open: boolean;
  user: UserSession | null;
  onClose: () => void;
  onAuthSuccess: (session: UserSession) => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
}

interface AddressRecord {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  district: string;
  postalCode: string | null;
  isDefault: boolean;
}

interface OrderRecord {
  id: number;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  totalLkr: number;
  trackingReference: string | null;
  courierName: string | null;
  createdAt: string;
  items: { productName: string; variantLabel: string; quantity: number; lineTotalLkr: number }[];
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  user,
  onClose,
  onAuthSuccess,
  onLogout,
  onOpenAdmin,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState<'profile' | 'orders' | 'addresses'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [profileName, setProfileName] = useState(user?.fullName || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    addressLine1: '',
    city: '',
    district: 'Colombo',
    postalCode: '',
    isDefault: true,
  });

  useEffect(() => {
    if (!open || !user) return;
    setProfileName(user.fullName || '');
    setProfilePhone(user.phone || '');

    fetch('/api/my-orders', { headers: { Authorization: `Bearer ${user.token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.orders && setOrders(d.orders))
      .catch(() => {});

    fetch('/api/addresses', { headers: { Authorization: `Bearer ${user.token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.addresses && setAddresses(d.addresses))
      .catch(() => {});
  }, [open, user]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setLoading(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Google sign-in failed.');
      onAuthSuccess({
        token: idToken,
        uid: data.user.uid,
        email: data.user.email,
        fullName: data.user.fullName || cred.user.displayName || 'Customer',
        phone: data.user.phone,
        role: data.user.role,
        provider: 'firebase',
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    setLoading(true);
    try {
      if (authMode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setAuthMessage(data.message);
        return;
      }

      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, fullName, phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');

      onAuthSuccess({
        token: data.token,
        uid: data.user.uid,
        email: data.user.email,
        fullName: data.user.fullName || data.user.email,
        phone: data.user.phone,
        role: data.user.role,
        provider: 'session',
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const res = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user.token}`,
      },
      body: JSON.stringify({ fullName: profileName, phone: profilePhone }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      onAuthSuccess({ ...user, fullName: data.user.fullName, phone: data.user.phone });
      setAuthMessage('Profile saved.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const res = await fetch('/api/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user.token}`,
      },
      body: JSON.stringify(newAddress),
    });
    const data = await res.json();
    if (res.ok && data.address) {
      setAddresses((prev) => [data.address, ...prev]);
      setNewAddress({
        label: 'Home',
        recipientName: '',
        phone: '',
        addressLine1: '',
        city: '',
        district: 'Colombo',
        postalCode: '',
        isDefault: false,
      });
    }
  };

  const handleDeleteAddress = async (id: number) => {
    if (!user) return;
    await fetch(`/api/addresses/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user.token}` },
    });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSignOut = async () => {
    if (user?.provider === 'firebase') {
      await logOutFirebase().catch(() => {});
    }
    onLogout();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1E1F]/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Customer Account">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#EBDADF] bg-[#FDF9F7] p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-lg text-[#5C474A] hover:bg-[#F5E8EA]"
        >
          <X className="h-5 w-5" />
        </button>

        {!user ? (
          <div>
            <p className="text-xs font-medium tracking-[0.16em] text-[#9E5A65]">HERA GLOW ACCOUNT</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#2E2022]">
              {authMode === 'login'
                ? 'Welcome Back'
                : authMode === 'register'
                  ? 'Create Your Account'
                  : 'Reset Password'}
            </h2>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#DEC9CD] bg-white text-sm font-medium text-[#2B1E1F] hover:border-[#9D4E5A]"
            >
              <span>Continue with Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-[#8A7073]">
              <span className="h-px flex-1 bg-[#EBDADF]" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-[#EBDADF]" />
            </div>

            {authError && (
              <p className="mb-3 rounded-lg bg-[#FCF0F2] p-3 text-xs text-[#8F2435]">{authError}</p>
            )}
            {authMessage && (
              <p className="mb-3 rounded-lg bg-[#F5F9F4] p-3 text-xs text-[#355033]">{authMessage}</p>
            )}

            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              {authMode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3437]">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3437]">Phone Number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                />
              </div>

              {authMode !== 'forgot' && (
                <div>
                  <label className="block text-xs font-medium text-[#4A3437]">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="h-11 w-full rounded-lg bg-[#9D4E5A] text-sm font-medium text-white hover:bg-[#843D49]"
              >
                {authMode === 'login'
                  ? 'Sign In'
                  : authMode === 'register'
                    ? 'Create Account'
                    : 'Request Password Reset'}
              </button>
            </form>

            <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-[#6B5658]">
              {authMode === 'login' ? (
                <>
                  <button type="button" onClick={() => setAuthMode('register')} className="text-[#9E5A65] hover:underline">
                    New to HERA GLOW? Register
                  </button>
                  <button type="button" onClick={() => setAuthMode('forgot')} className="hover:underline">
                    Forgot password?
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setAuthMode('login')} className="text-[#9D4E5A] hover:underline">
                  Back to Sign In
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBDADF] pb-4 pr-10">
              <div>
                <p className="text-xs text-[#7D6366]">{user.email}</p>
                <h2 className="font-display text-2xl font-semibold text-[#2E2022]">
                  {user.fullName || 'HERA GLOW Member'}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="h-9 rounded-lg bg-[#2B1E1F] px-3.5 text-xs font-medium text-white"
                  >
                    Admin Dashboard
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DEC9CD] bg-white px-3 text-xs font-medium text-[#4A3437]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>

            <div className="mt-4 flex gap-2 border-b border-[#EBDADF] pb-3">
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium ${
                  tab === 'orders' ? 'bg-[#9D4E5A] text-white' : 'text-[#5C474A] hover:bg-[#F5E8EA]'
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                Orders ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('addresses')}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium ${
                  tab === 'addresses' ? 'bg-[#9D4E5A] text-white' : 'text-[#5C474A] hover:bg-[#F5E8EA]'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                Addresses ({addresses.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('profile')}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium ${
                  tab === 'profile' ? 'bg-[#9D4E5A] text-white' : 'text-[#5C474A] hover:bg-[#F5E8EA]'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                Profile
              </button>
            </div>

            {tab === 'orders' && (
              <div className="mt-4 space-y-3">
                {orders.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#6B5658]">No orders placed yet.</p>
                ) : (
                  orders.map((ord) => (
                    <div key={ord.id} className="rounded-xl border border-[#EBDADF] bg-white p-4 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[#2B1E1F]">#{ord.orderNumber}</span>
                        <span className="text-xs font-medium text-[#9D4E5A]">
                          {ord.orderStatus} · {ord.paymentStatus.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#7D6366]">
                        {new Date(ord.createdAt).toLocaleDateString('en-LK')} · {ord.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-[#5C474A]">
                          {ord.trackingReference ? `Tracking: ${ord.courierName || 'Courier'} ${ord.trackingReference}` : 'Awaiting dispatch tracking'}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">{formatLkr(ord.totalLkr)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'addresses' && (
              <div className="mt-4 space-y-4">
                {addresses.map((addr) => (
                  <div key={addr.id} className="flex items-start justify-between rounded-xl border border-[#EBDADF] bg-white p-4 text-sm">
                    <div>
                      <p className="font-semibold text-[#2B1E1F]">
                        {addr.label} · {addr.recipientName}
                      </p>
                      <p className="text-xs text-[#5C474A]">
                        {addr.addressLine1}, {addr.city}, {addr.district} {addr.postalCode}
                      </p>
                      <p className="text-xs text-[#7D6366]">{addr.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      aria-label="Delete saved address"
                      className="text-[#9B8588] hover:text-[#9E2A3B]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}

                <form onSubmit={handleAddAddress} className="grid grid-cols-1 gap-3 rounded-xl border border-[#EBDADF] bg-white p-4 sm:grid-cols-2">
                  <p className="sm:col-span-2 flex items-center gap-1.5 text-xs font-semibold text-[#2B1E1F]">
                    <Plus className="h-3.5 w-3.5 text-[#9D4E5A]" /> Add Saved Delivery Address
                  </p>
                  <input type="text" required placeholder="Recipient Name" value={newAddress.recipientName} onChange={(e) => setNewAddress({ ...newAddress, recipientName: e.target.value })} className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs" />
                  <input type="tel" required placeholder="Phone (077...)" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs" />
                  <input type="text" required placeholder="Street Address" value={newAddress.addressLine1} onChange={(e) => setNewAddress({ ...newAddress, addressLine1: e.target.value })} className="sm:col-span-2 h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs" />
                  <input type="text" required placeholder="City" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs" />
                  <select value={newAddress.district} onChange={(e) => setNewAddress({ ...newAddress, district: e.target.value })} className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs">
                    {SRI_LANKA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <button type="submit" className="sm:col-span-2 h-9 rounded-lg bg-[#9D4E5A] text-xs font-medium text-white">
                    Save Address
                  </button>
                </form>
              </div>
            )}

            {tab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="mt-4 space-y-3 rounded-xl border border-[#EBDADF] bg-white p-4">
                {authMessage && <p className="text-xs text-[#4F6D4D]">{authMessage}</p>}
                <div>
                  <label className="block text-xs font-medium text-[#4A3437]">Full Name</label>
                  <input type="text" value={profileName} onChange={(e) => setProfileName(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] px-3 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3437]">Telephone Number</label>
                  <input type="tel" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] px-3 text-sm" />
                </div>
                <button type="submit" className="h-10 rounded-lg bg-[#9D4E5A] px-5 text-xs font-medium text-white">
                  Update Profile
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
