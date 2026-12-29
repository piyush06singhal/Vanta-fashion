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
} from '../../lib/adminStore';
import {
  ActivityLogEntry,
  AdminUserRecord,
  InventoryLogEntry,
  PreviewOrder,
  Product,
  PromotionRecord,
  StoreCollection,
  StoreSettings,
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
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<InventoryLogEntry[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [isLiveCatalog, setIsLiveCatalog] = useState(false);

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

  return (
    <AdminLayout
      activeSection={section}
      adminEmail={user.email ?? 'admin@vanta'}
      adminRole={roleState.role}
      isLiveCatalog={isLiveCatalog}
      refreshing={refreshing}
      lowStockCount={lowStockCount}
      pendingOrderCount={pendingOrderCount}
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
          seeding={seeding}
          onSeedBaseline={() => void handleSeedBaseline()}
          onNavigate={onChangeSection}
        />
      )}
      {section === 'products' && (
        <AdminProducts
          products={products}
          isLiveCatalog={isLiveCatalog}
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
          onChanged={handleDataChanged}
        />
      )}
      {section === 'orders' && (
        <AdminOrders orders={orders} onChanged={handleDataChanged} />
      )}
      {section === 'customers' && (
        <AdminCustomers customers={customers} orders={orders} />
      )}
      {section === 'promotions' && (
        <AdminPromotions promotions={promotions} onChanged={handleDataChanged} />
      )}
      {section === 'analytics' && (
        <AdminAnalytics orders={orders} products={products} />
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
