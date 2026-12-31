import { useCallback, useEffect, useState } from 'react';
import { CAMPAIGNS, CampaignRecord } from '../../data/campaigns';
import { PRODUCTS } from '../../data/catalog';
import {
  DEFAULT_COLLECTIONS,
  DEFAULT_STORE_SETTINGS,
} from '../../data/storeDefaults';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';
import {
  checkIsAdmin,
  countLowStockProducts,
  fetchActivityLogs,
  fetchAdminUsers,
  fetchAllCampaignsAdmin,
  fetchAllCollectionsAdmin,
  fetchAllCustomersAdmin,
  fetchAllOrdersAdmin,
  fetchAllProductsAdmin,
  fetchAllPromotionsAdmin,
  fetchInventoryLogs,
  fetchStoreSettings,
  seedBaselineStoreToFirestore,
  seedMissingBaselineStoreToFirestore,
} from '../../lib/adminStore';
import {
  DEFAULT_LOYALTY_RULES,
  DEFAULT_REFERRAL_RULES,
  fetchAllAbandonedCartsAdmin,
  fetchAllGiftCardsAdmin,
  fetchAllLoyaltyAccountsAdmin,
  fetchAllReferralCodesAdmin,
  fetchAllReferralsAdmin,
  fetchAllReviewsAdmin,
  fetchCartRecoveryCampaignsAdmin,
  fetchGiftCardTransactionsAdmin,
  fetchLoyaltyRewards,
  fetchLoyaltyRules,
  fetchLoyaltyTransactions,
  fetchReferralRules,
} from '../../lib/growthStore';
import { fetchNewsletterSubscribersAdmin } from '../../lib/newsletterStore';
import { fetchAllSupportTicketsAdmin } from '../../lib/supportStore';
import {
  AbandonedCartRecord,
  ActivityLogEntry,
  AdminUserRecord,
  CartRecoveryCampaign,
  GiftCardRecord,
  GiftCardTransaction,
  InventoryLogEntry,
  LoyaltyAccount,
  LoyaltyReward,
  LoyaltyRuleConfig,
  LoyaltyTransaction,
  NewsletterSubscriber,
  PreviewOrder,
  Product,
  ProductReview,
  PromotionRecord,
  ReferralCodeRecord,
  ReferralRecord,
  ReferralRuleConfig,
  StoreCollection,
  StoreSettings,
  SupportTicket,
  UserProfile,
} from '../../types';
import { AdminSection } from '../../utils/collectionRouting';
import { AdminAuthGate } from './AdminAuthGate';
import { AdminLayout } from './AdminLayout';
import { AdminDashboard } from './AdminDashboard';
import { AdminProducts } from './AdminProducts';
import { AdminCollections } from './AdminCollections';
import { AdminCampaigns } from './AdminCampaigns';
import { AdminInventory } from './AdminInventory';
import { AdminOrders } from './AdminOrders';
import { AdminCustomers } from './AdminCustomers';
import { AdminPromotions } from './AdminPromotions';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminMedia } from './AdminMedia';
import { AdminSettings } from './AdminSettings';
import { AdminActivityLog } from './AdminActivityLog';
import { AdminReviews } from './AdminReviews';
import { AdminLoyalty } from './AdminLoyalty';
import { AdminGiftCards } from './AdminGiftCards';
import { AdminReferrals } from './AdminReferrals';
import { AdminAbandonedCarts } from './AdminAbandonedCarts';
import { AdminNotifications } from './AdminNotifications';
import { AdminEngagement } from './AdminEngagement';
import { AdminSupport } from './AdminSupport';

interface AdminConsoleProps {
  section: AdminSection;
  onChangeSection: (section: AdminSection) => void;
  onReturnStorefront: () => void;
  onToast: (message: string) => void;
}

export function AdminConsole({
  section,
  onChangeSection,
  onReturnStorefront,
  onToast,
}: AdminConsoleProps) {
  const { authReady, user, signOutUser } = useAuth();
  const { refreshStoreData } = useStore();

  const [roleState, setRoleState] = useState<{
    checked: boolean;
    isAdmin: boolean;
    isSuperAdmin: boolean;
    role: string;
  }>({ checked: false, isAdmin: false, isSuperAdmin: false, role: '' });

  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [collections, setCollections] = useState<StoreCollection[]>(DEFAULT_COLLECTIONS);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(
    CAMPAIGNS.map((c) => ({ ...c, published: true }))
  );
  const [orders, setOrders] = useState<PreviewOrder[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<InventoryLogEntry[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [isLiveCatalog, setIsLiveCatalog] = useState(false);

  // Phase 5 growth states
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loyaltyRules, setLoyaltyRules] = useState<LoyaltyRuleConfig>(DEFAULT_LOYALTY_RULES);
  const [loyaltyRewards, setLoyaltyRewards] = useState<LoyaltyReward[]>([]);
  const [loyaltyAccounts, setLoyaltyAccounts] = useState<LoyaltyAccount[]>([]);
  const [loyaltyTransactions, setLoyaltyTransactions] = useState<LoyaltyTransaction[]>([]);
  const [giftCards, setGiftCards] = useState<GiftCardRecord[]>([]);
  const [giftCardTxs, setGiftCardTxs] = useState<GiftCardTransaction[]>([]);
  const [referralRules, setReferralRules] = useState<ReferralRuleConfig>(DEFAULT_REFERRAL_RULES);
  const [referralCodes, setReferralCodes] = useState<ReferralCodeRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCartRecord[]>([]);
  const [recoveryCampaigns, setRecoveryCampaigns] = useState<CartRecoveryCampaign[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);

  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const verifyRole = useCallback(async () => {
    if (!authReady) return;
    if (!user) {
      setRoleState({ checked: true, isAdmin: false, isSuperAdmin: false, role: '' });
      return;
    }
    const res = await checkIsAdmin(user.uid, user.email, user.emailVerified);
    setRoleState({
      checked: true,
      isAdmin: res.isAdmin,
      isSuperAdmin: res.isSuperAdmin,
      role: res.role ?? '',
    });
  }, [authReady, user]);

  useEffect(() => {
    void verifyRole();
  }, [verifyRole]);

  const loadAllAdminData = useCallback(async () => {
    setRefreshing(true);
    setLoadError(null);
    try {
      const [
        liveProducts,
        liveCollections,
        liveCampaigns,
        liveOrders,
        liveCustomers,
        livePromos,
        liveInvLogs,
        liveActLogs,
        liveAdmins,
        liveSettings,
        liveReviews,
        liveLoyaltyRules,
        liveLoyaltyRewards,
        liveLoyaltyAccounts,
        liveLoyaltyTxs,
        liveGiftCards,
        liveGiftCardTxs,
        liveReferralRules,
        liveReferralCodes,
        liveReferrals,
        liveAbandonedCarts,
        liveRecoveryCampaigns,
        liveSubscribers,
        liveSupportTickets,
      ] = await Promise.all([
        fetchAllProductsAdmin().catch(() => [] as Product[]),
        fetchAllCollectionsAdmin().catch(() => [] as StoreCollection[]),
        fetchAllCampaignsAdmin().catch(() => [] as CampaignRecord[]),
        fetchAllOrdersAdmin().catch(() => [] as PreviewOrder[]),
        fetchAllCustomersAdmin().catch(() => [] as UserProfile[]),
        fetchAllPromotionsAdmin().catch(() => [] as PromotionRecord[]),
        fetchInventoryLogs().catch(() => [] as InventoryLogEntry[]),
        fetchActivityLogs().catch(() => [] as ActivityLogEntry[]),
        fetchAdminUsers().catch(() => [] as AdminUserRecord[]),
        fetchStoreSettings(),
        fetchAllReviewsAdmin().catch(() => [] as ProductReview[]),
        fetchLoyaltyRules(),
        fetchLoyaltyRewards(false),
        fetchAllLoyaltyAccountsAdmin(),
        fetchLoyaltyTransactions(),
        fetchAllGiftCardsAdmin(),
        fetchGiftCardTransactionsAdmin(),
        fetchReferralRules(),
        fetchAllReferralCodesAdmin(),
        fetchAllReferralsAdmin(),
        fetchAllAbandonedCartsAdmin(),
        fetchCartRecoveryCampaignsAdmin(),
        fetchNewsletterSubscribersAdmin().catch(() => [] as NewsletterSubscriber[]),
        fetchAllSupportTicketsAdmin().catch(() => [] as SupportTicket[]),
      ]);

      if (liveProducts.length > 0) {
        setProducts(liveProducts);
        setIsLiveCatalog(true);
      } else {
        setProducts(PRODUCTS);
        setIsLiveCatalog(false);
      }
      setCollections(liveCollections.length > 0 ? liveCollections : DEFAULT_COLLECTIONS);
      setCampaigns(
        liveCampaigns.length > 0
          ? liveCampaigns
          : CAMPAIGNS.map((c) => ({ ...c, published: true }))
      );
      setOrders(liveOrders);
      setCustomers(liveCustomers);
      setPromotions(livePromos);
      setInventoryLogs(liveInvLogs);
      setActivityLogs(liveActLogs);
      setAdminUsers(liveAdmins);
      setSettings(liveSettings ?? DEFAULT_STORE_SETTINGS);
      setReviews(liveReviews);
      setLoyaltyRules(liveLoyaltyRules);
      setLoyaltyRewards(liveLoyaltyRewards);
      setLoyaltyAccounts(liveLoyaltyAccounts);
      setLoyaltyTransactions(liveLoyaltyTxs);
      setGiftCards(liveGiftCards);
      setGiftCardTxs(liveGiftCardTxs);
      setReferralRules(liveReferralRules);
      setReferralCodes(liveReferralCodes);
      setReferrals(liveReferrals);
      setAbandonedCarts(liveAbandonedCarts);
      setRecoveryCampaigns(liveRecoveryCampaigns);
      setSubscribers(liveSubscribers);
      setSupportTickets(liveSupportTickets);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load admin operations data.'
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (roleState.checked && roleState.isAdmin) {
      void loadAllAdminData();
    }
  }, [roleState.checked, roleState.isAdmin, loadAllAdminData]);

  const handleDataChanged = useCallback(
    async (message: string) => {
      onToast(message);
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
    },
    [loadAllAdminData, refreshStoreData, onToast]
  );

  const handleSeedBaseline = async () => {
    setSeeding(true);
    try {
      const res = await seedBaselineStoreToFirestore();
      await handleDataChanged(
        `Seeded ${res.productsSeeded} products, ${res.collectionsSeeded} collections, and ${res.campaignsSeeded} campaigns.`
      );
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to seed catalog.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSyncMissingBaseline = async () => {
    setSeeding(true);
    try {
      const res = await seedMissingBaselineStoreToFirestore();
      if (res.productsAdded === 0 && res.collectionsUpdated === 0 && res.campaignsUpdated === 0) {
        onToast('All Archive 04 garments are already synced in Firestore.');
      } else {
        await handleDataChanged(
          `Synced ${res.productsAdded} new garments, ${res.collectionsUpdated} collections, and ${res.campaignsUpdated} campaigns.`
        );
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to sync new archive pieces.');
    } finally {
      setSeeding(false);
    }
  };

  const missingBaselineCount = isLiveCatalog
    ? PRODUCTS.filter((p) => !products.some((lp) => lp.id === p.id)).length
    : 0;

  if (!authReady || (user && !roleState.checked)) {
    return (
      <AdminAuthGate
        mode="loading"
        onReturnStorefront={onReturnStorefront}
        onVerifiedRefresh={() => void verifyRole()}
      />
    );
  }

  if (!user) {
    return (
      <AdminAuthGate
        mode="unauthenticated"
        onReturnStorefront={onReturnStorefront}
        onVerifiedRefresh={() => void verifyRole()}
      />
    );
  }

  if (!user.emailVerified) {
    return (
      <AdminAuthGate
        mode="unverified"
        onReturnStorefront={onReturnStorefront}
        onVerifiedRefresh={() => void verifyRole()}
      />
    );
  }

  if (!roleState.isAdmin) {
    return (
      <AdminAuthGate
        mode="forbidden"
        onReturnStorefront={onReturnStorefront}
        onVerifiedRefresh={() => void verifyRole()}
      />
    );
  }

  const lowStockCount = isLiveCatalog
    ? countLowStockProducts(products, settings.lowStockDefaultThreshold)
    : 0;
  const pendingOrderCount = orders.filter(
    (o) =>
      o.orderStatus === 'placed' ||
      o.orderStatus === 'confirmed' ||
      o.orderStatus === 'processing'
  ).length;
  const openTicketCount = supportTickets.filter(
    (t) => t.status === 'open' || t.status === 'in-progress'
  ).length;

  return (
    <AdminLayout
      activeSection={section}
      adminEmail={user.email ?? 'admin@vanta'}
      adminRole={roleState.role}
      isLiveCatalog={isLiveCatalog}
      refreshing={refreshing}
      lowStockCount={lowStockCount}
      pendingOrderCount={pendingOrderCount}
      openTicketCount={openTicketCount}
      onSelectSection={onChangeSection}
      onRefresh={() => void loadAllAdminData()}
      onViewStorefront={() => {
        void refreshStoreData();
        onReturnStorefront();
      }}
      onSignOut={() => {
        void signOutUser().then(() => {
          onToast('Signed out of Admin Console');
          onReturnStorefront();
        });
      }}
    >
      {loadError && (
        <div className="mb-6 border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-4 py-3 text-xs text-[#7A2E2A]">
          {loadError}
        </div>
      )}

      {section === 'overview' && (
        <AdminDashboard
          products={products}
          orders={orders}
          inventoryLogs={inventoryLogs}
          settings={settings}
          isLiveCatalog={isLiveCatalog}
          missingBaselineCount={missingBaselineCount}
          seeding={seeding}
          onSeedBaseline={() => void handleSeedBaseline()}
          onSyncMissingBaseline={() => void handleSyncMissingBaseline()}
          onNavigate={onChangeSection}
        />
      )}
      {section === 'products' && (
        <AdminProducts
          products={products}
          isLiveCatalog={isLiveCatalog}
          seeding={seeding}
          onSeedBaseline={() => void handleSeedBaseline()}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'collections' && (
        <AdminCollections
          collections={collections}
          products={products}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'campaigns' && (
        <AdminCampaigns
          campaigns={campaigns}
          products={products}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'inventory' && (
        <AdminInventory
          products={products}
          inventoryLogs={inventoryLogs}
          settings={settings}
          isLiveCatalog={isLiveCatalog}
          seeding={seeding}
          onSeedBaseline={() => void handleSeedBaseline()}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'orders' && (
        <AdminOrders orders={orders} onChanged={handleDataChanged} />
      )}
      {section === 'customers' && (
        <AdminCustomers
          customers={customers}
          orders={orders}
          subscribers={subscribers}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'engagement' && (
        <AdminEngagement
          customers={customers}
          orders={orders}
          reviews={reviews}
          loyaltyAccounts={loyaltyAccounts}
          giftCards={giftCards}
          referrals={referrals}
          abandonedCarts={abandonedCarts}
          promotions={promotions}
        />
      )}
      {section === 'promotions' && (
        <AdminPromotions
          promotions={promotions}
          products={products}
          collections={collections}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'reviews' && (
        <AdminReviews reviews={reviews} onChanged={handleDataChanged} />
      )}
      {section === 'loyalty' && (
        <AdminLoyalty
          rules={loyaltyRules}
          rewards={loyaltyRewards}
          accounts={loyaltyAccounts}
          transactions={loyaltyTransactions}
          customers={customers}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'gift-cards' && (
        <AdminGiftCards
          cards={giftCards}
          transactions={giftCardTxs}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'referrals' && (
        <AdminReferrals
          rules={referralRules}
          codes={referralCodes}
          referrals={referrals}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'abandoned-carts' && (
        <AdminAbandonedCarts
          carts={abandonedCarts}
          campaigns={recoveryCampaigns}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'notifications' && (
        <AdminNotifications customers={customers} onChanged={handleDataChanged} />
      )}
      {section === 'support' && (
        <AdminSupport tickets={supportTickets} onChanged={handleDataChanged} />
      )}
      {section === 'analytics' && (
        <AdminAnalytics
          orders={orders}
          products={products}
          reviews={reviews}
          loyaltyAccounts={loyaltyAccounts}
          referrals={referrals}
          abandonedCarts={abandonedCarts}
          promotions={promotions}
        />
      )}
      {section === 'media' && <AdminMedia />}
      {section === 'settings' && (
        <AdminSettings
          settings={settings}
          adminEmail={user.email ?? ''}
          adminRole={roleState.role}
          isSuperAdmin={roleState.isSuperAdmin}
          adminUsers={adminUsers}
          onChanged={handleDataChanged}
        />
      )}
      {section === 'activity' && <AdminActivityLog logs={activityLogs} />}
    </AdminLayout>
  );
}
