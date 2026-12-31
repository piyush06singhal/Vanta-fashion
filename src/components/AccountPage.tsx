import { FormEvent, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, LogOut, RefreshCw } from 'lucide-react';
import { GarmentSize, Product, StylePreferences } from '../types';
import { AccountSection, hashToCleanPath } from '../utils/collectionRouting';
import { useAuth } from '../contexts/AuthContext';
import { EMAIL_REGEX } from '../lib/customerStore';
import { formatInr } from '../data/catalog';
import { OrdersPage, ORDER_STATUS_LABELS } from './OrdersPage';
import { OrderDetailPage } from './OrderDetailPage';
import { AddressBookSection } from './AddressBookSection';
import { WishlistPage } from './WishlistPage';
import { StylePreferencesSection } from './StylePreferencesSection';
import { MyReviewsSection } from './account/MyReviewsSection';
import { MyRewardsSection } from './account/MyRewardsSection';
import { MyGiftCardsSection } from './account/MyGiftCardsSection';
import { MyReferralsSection } from './account/MyReferralsSection';
import { MyNotificationsSection } from './account/MyNotificationsSection';
import { MyPreferencesSection } from './account/MyPreferencesSection';

interface AccountPageProps {
  section: AccountSection;
  orderRef?: string;
  products: Product[];
  wishlistIds: string[];
  wishlistColorPrefs: Record<string, string | undefined>;
  stylePreferences: StylePreferences;
  stylePersistenceNote: string;
  onSaveStylePreferences: (prefs: StylePreferences) => Promise<void> | void;
  onNavigateSection: (section: AccountSection, orderRef?: string) => void;
  onRemoveWishlist: (productId: string) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
  onAddToBag: (product: Product, colorId: string, size: GarmentSize) => void;
  onContinueShopping: () => void;
  onSignedOut: () => void;
  onOpenAdmin?: () => void;
  onReportOrderIssue?: (orderRef: string) => void;
}

const NAV_GROUPS: {
  title: string;
  items: { id: AccountSection; label: string }[];
}[] = [
  {
    title: 'Client Space',
    items: [
      { id: 'overview', label: 'Overview' },
      { id: 'profile', label: 'Profile' },
      { id: 'style', label: 'Style Profile' },
      { id: 'addresses', label: 'Addresses' },
    ],
  },
  {
    title: 'Orders & Archive',
    items: [
      { id: 'orders', label: 'Orders' },
      { id: 'wishlist', label: 'Wishlist' },
      { id: 'reviews', label: 'My Reviews' },
    ],
  },
  {
    title: 'Rewards & Updates',
    items: [
      { id: 'rewards', label: 'My Rewards' },
      { id: 'gift-cards', label: 'My Gift Cards' },
      { id: 'referrals', label: 'My Referrals' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'preferences', label: 'Preferences' },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function AccountPage({
  section,
  orderRef,
  products,
  wishlistIds,
  wishlistColorPrefs,
  stylePreferences,
  stylePersistenceNote,
  onSaveStylePreferences,
  onNavigateSection,
  onRemoveWishlist,
  onOpenProduct,
  onAddToBag,
  onContinueShopping,
  onSignedOut,
  onOpenAdmin,
  onReportOrderIssue,
}: AccountPageProps) {
  const {
    user,
    profile,
    addresses,
    orders,
    dataLoading,
    dataError,
    isVerified,
    resendVerificationEmail,
    refreshAuthUser,
    signOutUser,
    updateProfileData,
    saveAddress,
    deleteAddress,
    markDefaultAddress,
    cancelOrder,
  } = useAuth();

  // Profile Edit State
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Verification actions
  const [verifMsg, setVerifMsg] = useState<string | null>(null);
  const [verifBusy, setVerifBusy] = useState(false);

  useEffect(() => {
    setProfileName(profile?.fullName ?? user?.displayName ?? '');
    setProfileEmail(profile?.email ?? user?.email ?? '');
    setProfilePhone(profile?.phone ?? '');
  }, [profile, user]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!isVerified) {
      setProfileError('Please verify your email address before updating your profile.');
      return;
    }
    if (profileName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(profileEmail.trim())) {
      setProfileError('Please enter a valid email address.');
      return;
    }
    if (profilePhone.trim() && profilePhone.replace(/\D/g, '').length < 10) {
      setProfileError('Enter a valid 10-digit mobile number or leave blank.');
      return;
    }

    setProfileBusy(true);
    try {
      await updateProfileData({
        fullName: profileName.trim(),
        email: profileEmail.trim(),
        phone: profilePhone.trim(),
      });
      setEditingProfile(false);
      setProfileSuccess('Profile changes saved.');
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Unable to save profile changes.'
      );
    } finally {
      setProfileBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setVerifBusy(true);
    setVerifMsg(null);
    try {
      await resendVerificationEmail();
      setVerifMsg(`Verification email sent to ${user?.email}.`);
    } catch (err) {
      setVerifMsg(
        err instanceof Error ? err.message : 'Could not resend verification email.'
      );
    } finally {
      setVerifBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerifBusy(true);
    setVerifMsg(null);
    try {
      await refreshAuthUser();
      setVerifMsg('Account verification status refreshed.');
    } catch {
      setVerifMsg('Unable to refresh status right now.');
    } finally {
      setVerifBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    onSignedOut();
  };

  const displayName = profile?.fullName || user?.displayName || 'Client';
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
  const recentOrders = orders.slice(0, 3);
  const activeOrder = orderRef
    ? orders.find((o) => o.orderRef.toLowerCase() === orderRef.toLowerCase()) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Dark Masthead */}
      <section className="bg-[#080808] pt-24 pb-12 text-[#F2F0EB] md:pt-32 md:pb-14">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EB]/14 pb-6">
            <span className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7]">
              Private Client Space · {user?.email}
            </span>
            <div className="flex flex-wrap items-center gap-5">
              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 border border-[#F2F0EB]/35 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808]"
                >
                  <span>Admin Console</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8"
          >
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
              Welcome Back
            </p>
            <h1 className="mt-2 font-display text-[clamp(2.6rem,5.5vw,4.8rem)] font-bold uppercase leading-[0.88] text-[#F2F0EB]">
              {displayName}.
            </h1>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1600px] px-5 py-10 md:px-10 md:py-16 lg:px-12">
        {/* Email Verification Notice */}
        {!isVerified && (
          <div className="mb-8 flex flex-col gap-4 border border-[#111111]/25 bg-[#EAE6DE] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs leading-relaxed text-[#2C2A27]">
              <p className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                Email Verification Required for Account Changes
              </p>
              <p className="mt-1">
                Verify <span className="font-medium">{user?.email}</span> to save profile edits, delivery addresses, wishlist sync, and orders to your private cloud account.
              </p>
              {verifMsg && <p className="mt-1.5 font-medium text-[#111111]">{verifMsg}</p>}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                disabled={verifBusy}
                onClick={handleResendVerification}
                className="h-9 bg-[#111111] px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB] disabled:opacity-50"
              >
                Resend Email
              </button>
              <button
                type="button"
                disabled={verifBusy}
                onClick={handleRefreshVerification}
                className="inline-flex h-9 items-center gap-1.5 border border-[#111111]/30 px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Refresh Status</span>
              </button>
            </div>
          </div>
        )}

        {dataError && (
          <div
            role="alert"
            className="mb-8 border border-[#7A2E2A]/40 bg-[#F8EAE8] px-5 py-3.5 text-xs text-[#6A2E2A]"
          >
            {dataError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Account Navigation Sidebar (Desktop Grouped List) / Structured Grid (Mobile/Tablet) */}
          <aside className="lg:col-span-3">
            {/* Mobile & Tablet Clean Grid Nav */}
            <nav
              aria-label="Account navigation mobile"
              className="grid grid-cols-2 gap-2 border-b border-[#111111]/14 pb-6 sm:grid-cols-3 lg:hidden"
            >
              {ALL_NAV_ITEMS.map((item) => {
                const active =
                  section === item.id ||
                  (section === 'order-detail' && item.id === 'orders');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateSection(item.id)}
                    className={`flex h-10 items-center justify-between gap-2 border px-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                        : 'border-[#111111]/18 bg-[#EAE6DE]/40 text-[#2F2D29] hover:border-[#111111]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {item.id === 'wishlist' && wishlistIds.length > 0 && (
                      <span className="font-mono-tabular shrink-0 text-[10px]">
                        [{wishlistIds.length}]
                      </span>
                    )}
                    {item.id === 'orders' && orders.length > 0 && (
                      <span className="font-mono-tabular shrink-0 text-[10px]">
                        [{orders.length}]
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Desktop Grouped Navigation */}
            <nav
              aria-label="Account navigation"
              className="hidden lg:block lg:space-y-6 lg:border-r lg:border-[#111111]/14 lg:pr-8"
            >
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <p className="font-mono-tabular pb-1 text-[10px] uppercase tracking-[0.2em] text-[#4B4742]">
                    {group.title}
                  </p>
                  {group.items.map((item) => {
                    const active =
                      section === item.id ||
                      (section === 'order-detail' && item.id === 'orders');
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onNavigateSection(item.id)}
                        className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                          active
                            ? 'bg-[#111111] text-[#F2F0EB]'
                            : 'text-[#4B4742] hover:bg-[#EAE6DE]/70 hover:text-[#111111]'
                        }`}
                      >
                        <span>{item.label}</span>
                        {item.id === 'wishlist' && wishlistIds.length > 0 && (
                          <span className="font-mono-tabular text-[10px]">
                            [{wishlistIds.length}]
                          </span>
                        )}
                        {item.id === 'orders' && orders.length > 0 && (
                          <span className="font-mono-tabular text-[10px]">
                            [{orders.length}]
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}

              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="flex w-full items-center justify-between border border-[#111111]/25 bg-[#EAE6DE] px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                >
                  <span>Admin Console</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full border-t border-[#111111]/14 pt-5 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-[#4B4742] transition-colors hover:text-[#6A2E2A]"
              >
                Sign Out
              </button>
            </nav>
          </aside>

          {/* Main Account Panel */}
          <div className="lg:col-span-9">
            {section === 'overview' && (
              <div className="space-y-12">
                {/* Summary Counters */}
                <div className="grid grid-cols-1 gap-6 border-t border-b border-[#111111]/14 py-8 sm:grid-cols-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                      Orders Placed
                    </p>
                    <p className="font-mono-tabular mt-2 text-3xl font-medium text-[#111111]">
                      {orders.length}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateSection('orders')}
                      className="mt-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4"
                    >
                      View Orders
                    </button>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                      Saved Wishlist
                    </p>
                    <p className="font-mono-tabular mt-2 text-3xl font-medium text-[#111111]">
                      {wishlistIds.length}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateSection('wishlist')}
                      className="mt-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4"
                    >
                      Open Wishlist
                    </button>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                      Saved Addresses
                    </p>
                    <p className="font-mono-tabular mt-2 text-3xl font-medium text-[#111111]">
                      {addresses.length}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateSection('addresses')}
                      className="mt-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4"
                    >
                      Manage Addresses
                    </button>
                  </div>
                </div>

                {/* Profile & Default Address Snapshot */}
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                  <div className="border-t border-[#111111]/14 pt-6">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                        Profile Details
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigateSection('profile')}
                        className="text-[10px] uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="mt-3 text-base font-semibold text-[#111111]">
                      {displayName}
                    </p>
                    <p className="mt-1 text-sm text-[#3B3935]">{profile?.email || user?.email}</p>
                    <p className="font-mono-tabular mt-1 text-xs text-[#595651]">
                      {profile?.phone || 'No mobile number saved'}
                    </p>
                  </div>

                  <div className="border-t border-[#111111]/14 pt-6">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                        Default Delivery Address
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigateSection('addresses')}
                        className="text-[10px] uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4"
                      >
                        Manage
                      </button>
                    </div>
                    {defaultAddress ? (
                      <div className="mt-3 space-y-0.5 text-sm text-[#3B3935]">
                        <p className="font-semibold text-[#111111]">
                          {defaultAddress.fullName}
                        </p>
                        <p>{defaultAddress.line1}</p>
                        <p>
                          {defaultAddress.city}, {defaultAddress.state}{' '}
                          <span className="font-mono-tabular">
                            {defaultAddress.postalCode}
                          </span>
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-[#595651]">
                        No delivery address saved yet.
                      </p>
                    )}
                  </div>
                </div>

                {/* Recent Orders */}
                <div className="border-t border-[#111111]/14 pt-8">
                  <div className="flex items-baseline justify-between">
                    <h2 className="font-display text-3xl font-bold uppercase text-[#111111]">
                      Recent Orders
                    </h2>
                    {orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateSection('orders')}
                        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] underline underline-offset-4"
                      >
                        <span>View All</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  {recentOrders.length === 0 ? (
                    <p className="mt-4 text-sm text-[#595651]">
                      You have not placed any orders on this account yet.
                    </p>
                  ) : (
                    <div className="mt-5 divide-y divide-[#111111]/12 border-t border-b border-[#111111]/12">
                      {recentOrders.map((order) => (
                        <div
                          key={order.orderRef}
                          className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
                        >
                          <div>
                            <p className="font-mono-tabular font-semibold text-[#111111]">
                              {order.orderRef}
                            </p>
                            <p className="text-xs text-[#595651]">
                              {order.createdAt} ·{' '}
                              {ORDER_STATUS_LABELS[order.orderStatus ?? 'placed']}
                            </p>
                          </div>
                          <div className="flex items-center gap-6">
                            <span className="font-mono-tabular font-medium text-[#111111]">
                              {formatInr(order.totalInr)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigateSection('order-detail', order.orderRef)}
                              className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'profile' && (
              <div className="max-w-xl space-y-8">
                <div className="flex items-end justify-between border-b border-[#111111]/14 pb-6">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
                      Personal Information
                    </p>
                    <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
                      Profile
                    </h2>
                  </div>
                  {!editingProfile && (
                    <button
                      type="button"
                      disabled={!isVerified}
                      onClick={() => {
                        setProfileError(null);
                        setProfileSuccess(null);
                        setEditingProfile(true);
                      }}
                      className="h-10 border border-[#111111]/30 px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-45"
                    >
                      Edit Profile
                    </button>
                  )}
                </div>

                {profileError && (
                  <div
                    role="alert"
                    className="border border-[#7A2E2A]/40 bg-[#F8EAE8] px-5 py-3 text-xs font-medium text-[#6A2E2A]"
                  >
                    {profileError}
                  </div>
                )}
                {profileSuccess && (
                  <div
                    role="status"
                    className="border border-[#111111]/25 bg-[#EAE6DE] px-5 py-3 text-xs text-[#111111]"
                  >
                    {profileSuccess}
                  </div>
                )}

                {!editingProfile ? (
                  <dl className="divide-y divide-[#111111]/14 border-b border-[#111111]/14 text-sm">
                    <div className="grid grid-cols-3 py-4">
                      <dt className="text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        Full Name
                      </dt>
                      <dd className="col-span-2 font-medium text-[#111111]">
                        {displayName}
                      </dd>
                    </div>
                    <div className="grid grid-cols-3 py-4">
                      <dt className="text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        Email
                      </dt>
                      <dd className="col-span-2 text-[#111111]">
                        {profile?.email || user?.email}
                      </dd>
                    </div>
                    <div className="grid grid-cols-3 py-4">
                      <dt className="text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        Mobile
                      </dt>
                      <dd className="font-mono-tabular col-span-2 text-[#111111]">
                        {profile?.phone || 'Not provided'}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <form onSubmit={handleSaveProfile} className="space-y-6">
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        value={profileEmail}
                        onChange={(e) => setProfileEmail(e.target.value)}
                        className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                        Mobile Number
                      </label>
                      <input
                        type="tel"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] outline-none focus:border-[#111111]"
                      />
                    </div>

                    <div className="flex gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={profileBusy}
                        className="h-11 bg-[#111111] px-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] disabled:opacity-60"
                      >
                        {profileBusy ? 'Saving…' : 'Save Changes'}
                      </button>
                      <button
                        type="button"
                        disabled={profileBusy}
                        onClick={() => {
                          setEditingProfile(false);
                          setProfileName(profile?.fullName ?? user?.displayName ?? '');
                          setProfileEmail(profile?.email ?? user?.email ?? '');
                          setProfilePhone(profile?.phone ?? '');
                        }}
                        className="h-11 border border-[#111111]/25 px-6 text-[11px] font-medium uppercase tracking-[0.18em] text-[#111111]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {section === 'style' && (
              <div className="max-w-3xl">
                <StylePreferencesSection
                  theme="light"
                  preferences={stylePreferences}
                  onSave={onSaveStylePreferences}
                  persistenceNote={stylePersistenceNote}
                />
              </div>
            )}

            {section === 'orders' && (
              <OrdersPage
                orders={orders}
                loading={dataLoading}
                onOpenOrder={(ref) => onNavigateSection('order-detail', ref)}
                onContinueShopping={onContinueShopping}
              />
            )}

            {section === 'order-detail' && (
              <OrderDetailPage
                order={activeOrder}
                orderRef={orderRef}
                canCancel={Boolean(activeOrder && activeOrder.userId === user?.uid)}
                isVerified={isVerified}
                onBackToOrders={() => onNavigateSection('orders')}
                onCancelOrder={cancelOrder}
                onReportIssue={onReportOrderIssue}
              />
            )}

            {section === 'addresses' && (
              <AddressBookSection
                addresses={addresses}
                isVerified={isVerified}
                onSaveAddress={saveAddress}
                onDeleteAddress={deleteAddress}
                onSetDefault={markDefaultAddress}
              />
            )}

            {section === 'wishlist' && (
              <WishlistPage
                products={products}
                wishlistIds={wishlistIds}
                colorPreferences={wishlistColorPrefs}
                onRemoveWishlist={onRemoveWishlist}
                onOpenProduct={onOpenProduct}
                onAddToBag={onAddToBag}
                onContinueShopping={onContinueShopping}
              />
            )}

            {section === 'reviews' && <MyReviewsSection />}

            {section === 'rewards' && <MyRewardsSection />}

            {section === 'gift-cards' && <MyGiftCardsSection />}

            {section === 'referrals' && <MyReferralsSection />}

            {section === 'notifications' && (
              <MyNotificationsSection
                onOpenLink={(hash) => {
                  const nextPath = hash.startsWith('/') ? hash : hashToCleanPath(hash);
                  window.history.pushState({}, '', nextPath);
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
              />
            )}

            {section === 'preferences' && <MyPreferencesSection />}
          </div>
        </div>
      </section>
    </div>
  );
}
