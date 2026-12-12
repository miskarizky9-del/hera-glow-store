import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import type { StoreSettings, UserSession } from '../types/store.ts';

interface NavbarProps {
  store: StoreSettings;
  cartCount: number;
  wishlistCount: number;
  user: UserSession | null;
  currentView: string;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onSearchSubmit: (query: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  store,
  cartCount,
  wishlistCount,
  user,
  currentView,
  onNavigate,
  onOpenCart,
  onOpenAccount,
  onSearchSubmit,
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchValue.trim());
    setSearchOpen(false);
    setMobileOpen(false);
  };

  const navItems = [
    { id: 'shop', label: 'Shop' },
    { id: 'best-sellers', label: 'Best Sellers' },
    { id: 'skin-concerns', label: 'Skin Concerns' },
    { id: 'about', label: 'About Us' },
    { id: 'journal', label: 'Journal' },
    { id: 'contact', label: 'Contact' },
  ];

  const handleNavClick = (id: string) => {
    setMobileOpen(false);
    if (id === 'best-sellers') {
      onNavigate('shop', { filter: 'best-sellers' });
    } else if (id === 'skin-concerns') {
      onNavigate('home', { section: 'skin-concerns' });
    } else if (id === 'journal') {
      onNavigate('home', { section: 'journal' });
    } else {
      onNavigate(id);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#EFE0E3] bg-[#FFFDFC]/95 backdrop-blur-md">
      {/* Thin Pastel Blush Announcement Bar */}
      {store.announcementEnabled && !bannerDismissed && (
        <div className="relative flex h-8 items-center justify-center border-b border-[#F2DFE3] bg-[#FAF0F2] px-10 text-xs text-[#4A3538]">
          <p className="truncate text-center tracking-wide">{store.announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 flex h-6 w-6 items-center justify-center text-[#8B7175] hover:text-[#2E2022]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Clean Three-Zone Luxury Top Bar */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#2E2022] hover:bg-[#FAF0F2] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-2xl font-semibold tracking-[0.16em] text-[#2E2022] whitespace-nowrap shrink-0"
          >
            HERA GLOW
          </button>
        </div>

        <nav className="hidden lg:flex items-center gap-6 xl:gap-7 text-[13px] font-medium text-[#6A5759]" aria-label="Primary">
          {navItems.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#2E2022] ${
                  active ? 'text-[#9E5A65] font-semibold' : ''
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-px bg-[#9E5A65]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search products"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#3E2E30] hover:bg-[#FAF0F2] transition-colors"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('wishlist')}
            aria-label={`Wishlist (${wishlistCount})`}
            className="relative hidden sm:flex h-10 w-10 items-center justify-center rounded-lg text-[#3E2E30] hover:bg-[#FAF0F2] transition-colors"
          >
            <Heart className="h-4 w-4" />
            {wishlistCount > 0 && (
              <span className="absolute top-1.5 right-1.5 text-[10px] font-semibold tabular-nums text-[#9E5A65]">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            aria-label={user ? `Account (${user.email})` : 'Customer account'}
            className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#3E2E30] hover:bg-[#FAF0F2] transition-colors whitespace-nowrap shrink-0"
          >
            <User className="h-4 w-4" />
            <span className="hidden md:inline">{user ? user.fullName.split(' ')[0] || 'Account' : 'Account'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Shopping bag (${cartCount} items)`}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#9E5A65] px-3.5 text-xs font-medium text-white hover:bg-[#8A4A55] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Bag</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#EFE0E3] bg-[#FFFDFC] px-4 py-3 sm:px-6">
          <form onSubmit={handleSearch} className="mx-auto flex max-w-2xl items-center gap-2">
            <input
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search serums, cleansers, niacinamide, SPF..."
              autoFocus
              className="h-10 flex-1 rounded-lg border border-[#E6D2D6] bg-[#FDF9FA] px-3.5 text-sm text-[#2E2022] placeholder:text-[#9D878A] focus:border-[#9E5A65] focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#2E2022] px-5 text-xs font-medium text-white hover:bg-[#443134] whitespace-nowrap shrink-0"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#6A5759] hover:bg-[#FAF0F2]"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#EFE0E3] bg-[#FFFDFC] px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className="flex h-11 items-center justify-between rounded-lg px-3 text-sm font-medium text-[#2E2022] hover:bg-[#FAF0F2]"
              >
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('wishlist');
              }}
              className="flex h-11 items-center justify-between rounded-lg px-3 text-sm font-medium text-[#2E2022] hover:bg-[#FAF0F2]"
            >
              <span>Saved Wishlist ({wishlistCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('track-order');
              }}
              className="flex h-11 items-center justify-between rounded-lg px-3 text-sm font-medium text-[#2E2022] hover:bg-[#FAF0F2]"
            >
              <span>Track Order</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
};
