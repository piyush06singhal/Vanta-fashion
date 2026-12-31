import { ReactNode, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  Boxes,
  ExternalLink,
  FolderKanban,
  Gift,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  RefreshCw,
  Settings,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AdminSection } from '../../utils/collectionRouting';

interface AdminLayoutProps {
  activeSection: AdminSection;
  adminEmail: string;
  adminRole: string;
  isLiveCatalog: boolean;
  refreshing: boolean;
  lowStockCount: number;
  pendingOrderCount: number;
  openTicketCount: number;
  onSelectSection: (section: AdminSection) => void;
  onRefresh: () => void;
  onViewStorefront: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_GROUPS: {
  label: string;
  items: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[];
}[] = [
  {
    label: 'Overview',
    items: [
      { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { id: 'products', label: 'Products', icon: Package },
      { id: 'collections', label: 'Collections', icon: FolderKanban },
      { id: 'campaigns', label: 'Campaigns', icon: Sparkles },
      { id: 'inventory', label: 'Inventory', icon: Boxes },
      { id: 'media', label: 'Media Library', icon: ImageIcon },
    ],
  },
  {
    label: 'Commerce',
    items: [
      { id: 'orders', label: 'Orders', icon: ShoppingBag },
      { id: 'support', label: 'Support Tickets', icon: LifeBuoy },
      { id: 'customers', label: 'Customers', icon: Users },
      { id: 'promotions', label: 'Promotions', icon: Tag },
    ],
  },
  {
    label: 'Growth & Retention',
    items: [
      { id: 'engagement', label: 'Engagement', icon: TrendingUp },
      { id: 'reviews', label: 'Reviews', icon: MessageSquare },
      { id: 'loyalty', label: 'Loyalty', icon: Trophy },
      { id: 'gift-cards', label: 'Gift Cards', icon: Gift },
      { id: 'referrals', label: 'Referrals', icon: Share2 },
      { id: 'abandoned-carts', label: 'Abandoned Carts', icon: ShoppingCart },
      { id: 'notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'activity', label: 'Activity Log', icon: History },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const SECTION_TITLES: Record<AdminSection, string> = {
  overview: 'Dashboard',
  engagement: 'Customer Engagement',
  products: 'Products',
  collections: 'Collections',
  campaigns: 'Campaigns',
  inventory: 'Inventory',
  orders: 'Orders',
  customers: 'Customers',
  promotions: 'Promotions',
  reviews: 'Review Moderation',
  loyalty: 'Loyalty & Rewards',
  'gift-cards': 'Gift Cards',
  referrals: 'Referral Programme',
  'abandoned-carts': 'Abandoned Carts',
  notifications: 'Notifications',
  support: 'Support Tickets',
  analytics: 'Sales & Retention Analytics',
  media: 'Media Library',
  settings: 'Store Settings',
  activity: 'Activity Log',
};

export function AdminLayout({
  activeSection,
  adminEmail,
  adminRole,
  isLiveCatalog,
  refreshing,
  lowStockCount,
  pendingOrderCount,
  openTicketCount,
  onSelectSection,
  onRefresh,
  onViewStorefront,
  onSignOut,
  children,
}: AdminLayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderNav = (onAfterClick?: () => void) => (
    <div className="flex h-full flex-col bg-[#080808] text-[#F2F0EB]">
      <div className="flex items-center justify-between border-b border-[#F2F0EB]/12 px-5 py-5">
        <div>
          <p className="font-display text-2xl font-bold uppercase leading-none tracking-[0.06em]">
            VANTA
          </p>
          <p className="mt-1 font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#B6B0A7]">
            Admin Console
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="p-1 text-[#B6B0A7] hover:text-[#F2F0EB] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="px-3 pb-1.5 font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#A39D94]">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const badge =
                  item.id === 'inventory' && lowStockCount > 0
                    ? lowStockCount
                    : item.id === 'orders' && pendingOrderCount > 0
                      ? pendingOrderCount
                      : item.id === 'support' && openTicketCount > 0
                        ? openTicketCount
                        : null;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      onAfterClick?.();
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-xs uppercase tracking-[0.14em] transition-colors ${
                      active
                        ? 'bg-[#F2F0EB] font-semibold text-[#080808]'
                        : 'text-[#B6B0A7] hover:bg-[#F2F0EB]/8 hover:text-[#F2F0EB]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {badge !== null && (
                      <span
                        className={`font-mono-tabular text-[10px] px-1.5 py-0.5 ${
                          active
                            ? 'bg-[#080808] text-[#F2F0EB]'
                            : 'bg-[#F2F0EB]/14 text-[#F2F0EB]'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#F2F0EB]/15 px-4 py-4">
        <p className="truncate text-[11px] font-medium text-[#F2F0EB]">{adminEmail}</p>
        <p className="mt-0.5 font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#C4BEB4]">
          Role: {adminRole}
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={onViewStorefront}
            className="flex h-9 w-full items-center justify-center gap-2 border border-[#F2F0EB]/20 text-[10px] uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB]/10"
          >
            <ExternalLink className="h-3 w-3" />
            <span>Storefront</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex h-9 w-full items-center justify-center gap-2 text-[10px] uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
          >
            <LogOut className="h-3 w-3" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex bg-[#080808]/65 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-64 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {renderNav(() => setMobileNavOpen(false))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#111111]/12 bg-[#F2F0EB]/95 px-4 backdrop-blur-sm md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="border border-[#111111]/18 p-2 text-[#111111] lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#4B4742]">
                VANTA Operations
              </p>
              <h1 className="font-display text-2xl font-bold uppercase leading-none text-[#111111]">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden border border-[#111111]/15 px-2.5 py-1 font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#3B3935] sm:inline-flex">
              {isLiveCatalog ? 'Live Firestore' : 'Bundled Fallback'}
            </span>
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              className="inline-flex h-9 items-center gap-2 border border-[#111111]/20 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
