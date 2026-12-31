import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Trash2, X } from 'lucide-react';
import { PreviewOrder, Product } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface AccountDrawerProps {
  open: boolean;
  wishlistIds: string[];
  products: Product[];
  orders: PreviewOrder[];
  memberName: string | null;
  memberEmail?: string | null;
  isAuthenticated: boolean;
  onSignOut: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenAccountPage: (section?: 'overview' | 'orders' | 'wishlist') => void;
  onOpenAdmin?: () => void;
  onClose: () => void;
  onRemoveWishlist: (productId: string) => void;
  onOpenProduct: (product: Product) => void;
  onOpenOrder?: (orderRef: string) => void;
  initialTab?: 'wishlist' | 'orders';
}

export function AccountDrawer({
  open,
  wishlistIds,
  products,
  orders,
  memberName,
  memberEmail,
  isAuthenticated,
  onSignOut,
  onOpenAuth,
  onOpenAccountPage,
  onOpenAdmin,
  onClose,
  onRemoveWishlist,
  onOpenProduct,
  onOpenOrder,
  initialTab = 'wishlist',
}: AccountDrawerProps) {
  const [tab, setTab] = useState<'wishlist' | 'orders'>(initialTab);

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#080808]/75 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Member Account"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[440px] flex-col bg-[#F2F0EB] text-[#111111]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#111111]/14 px-6 py-5">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em]">
                  Account
                </h2>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  {memberName ? `Studio Member · ${memberName}` : 'Saved Archive & Preferences'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account drawer"
                className="flex h-10 w-10 items-center justify-center text-[#111111] hover:opacity-65"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            {/* Authenticated Member / Sign-In Strip */}
            <div className="border-b border-[#111111]/14 bg-[#EAE6DE] px-6 py-5">
              {isAuthenticated ? (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111]">
                        {memberName || 'VANTA Client'}
                      </p>
                      <p className="mt-0.5 text-xs text-[#595651]">
                        {memberEmail || 'Signed in · India (INR)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="text-[11px] uppercase tracking-[0.16em] text-[#595651] underline underline-offset-4 hover:text-[#111111]"
                    >
                      Sign Out
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAccountPage('overview');
                    }}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 bg-[#111111] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                  >
                    <span>Open Account Dashboard</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  {onOpenAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdmin();
                      }}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 border border-[#111111]/35 bg-[#F2F0EB] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      <span>Open Admin Console</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#595651]">
                    Sign in to sync addresses, wishlist & orders
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth('login');
                      }}
                      className="h-10 bg-[#111111] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth('register');
                      }}
                      className="h-10 border border-[#111111]/30 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      Register
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-[#111111]/14 text-[11px] font-medium uppercase tracking-[0.18em]">
              <button
                type="button"
                onClick={() => setTab('wishlist')}
                className={`py-3.5 transition-colors ${
                  tab === 'wishlist'
                    ? 'border-b-2 border-[#111111] text-[#111111]'
                    : 'text-[#595651] hover:text-[#111111]'
                }`}
              >
                Saved ({savedProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`py-3.5 transition-colors ${
                  tab === 'orders'
                    ? 'border-b-2 border-[#111111] text-[#111111]'
                    : 'text-[#595651] hover:text-[#111111]'
                }`}
              >
                Reservations ({orders.length})
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {tab === 'wishlist' ? (
                savedProducts.length === 0 ? (
                  <div className="py-12">
                    <p className="font-display text-3xl uppercase text-[#111111]">
                      No saved pieces yet.
                    </p>
                    <p className="mt-2 text-sm text-[#595651]">
                      Select the heart icon on any silhouette to curate your personal edit.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#111111]/12">
                    {savedProducts.map((product) => (
                      <div key={product.id} className="flex gap-4 py-4 first:pt-0">
                        <div className="h-24 w-20 shrink-0 overflow-hidden bg-[#DDD9D0]">
                          <EditorialImage
                            src={product.primaryImage}
                            alt={product.name}
                            objectPosition={product.primaryObjectPosition}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="flex flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-semibold text-[#111111]">
                                {product.name}
                              </h3>
                              <p className="font-mono-tabular mt-0.5 text-xs text-[#595651]">
                                {formatInr(product.priceInr)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveWishlist(product.id)}
                              aria-label={`Remove ${product.name} from saved`}
                              className="p-1 text-[#595651] hover:text-[#111111]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenProduct(product);
                            }}
                            className="inline-flex w-fit items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4 hover:opacity-65"
                          >
                            <span>Select Size & Add</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : orders.length === 0 ? (
                <div className="py-12">
                  <p className="font-display text-3xl uppercase text-[#111111]">
                    No reservations yet.
                  </p>
                  <p className="mt-2 text-sm text-[#595651]">
                    Preview reservations placed from your shopping bag will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#111111]/12">
                  {orders.map((order) => {
                    const statusLabel = (order.orderStatus ?? 'placed').replace(/_/g, ' ');
                    const badgeClass =
                      order.orderStatus === 'cancelled'
                        ? 'text-[#7F1D1D]'
                        : order.orderStatus === 'delivered'
                          ? 'text-[#14532D]'
                          : 'text-[#595651]';
                    return (
                      <div key={order.orderRef} className="space-y-1.5 py-4 first:pt-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-semibold text-[#111111]">
                            {order.orderRef}
                          </span>
                          <span className={`text-[10px] font-medium uppercase tracking-[0.16em] ${badgeClass}`}>
                            {statusLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#595651]">
                          <span>
                            {order.createdAt} · {order.itemsCount}{' '}
                            {order.itemsCount === 1 ? 'piece' : 'pieces'}
                          </span>
                          <span className="font-mono-tabular font-medium text-[#111111]">
                            {formatInr(order.totalInr)}
                          </span>
                        </div>
                        {order.trackingNumber && (
                          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#595651]">
                            {order.trackingCarrier ? `${order.trackingCarrier} · ` : ''}
                            {order.trackingNumber}
                          </p>
                        )}
                        {onOpenOrder && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenOrder(order.orderRef);
                            }}
                            className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4 hover:opacity-65"
                          >
                            <span>Track Order</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
