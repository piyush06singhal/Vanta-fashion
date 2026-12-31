import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { CAMPAIGNS, CampaignRecord } from '../data/campaigns';
import { ARCHIVE_EXPANSION_IDS, PRODUCTS } from '../data/catalog';
import {
  DEFAULT_COLLECTIONS,
  DEFAULT_STORE_SETTINGS,
} from '../data/storeDefaults';
import {
  fetchPublishedCampaigns,
  fetchPublishedCollections,
  fetchPublishedProducts,
  fetchStoreSettings,
} from '../lib/adminStore';
import { Product, StoreCollection, StoreSettings } from '../types';

interface StoreContextValue {
  products: Product[];
  collections: StoreCollection[];
  campaigns: CampaignRecord[];
  settings: StoreSettings;
  isLiveCatalog: boolean;
  storeLoading: boolean;
  refreshStoreData: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [collections, setCollections] = useState<StoreCollection[]>(DEFAULT_COLLECTIONS);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(
    CAMPAIGNS.map((c) => ({ ...c, published: true }))
  );
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [isLiveCatalog, setIsLiveCatalog] = useState(false);
  const [storeLoading, setStoreLoading] = useState(false);

  const refreshStoreData = useCallback(async () => {
    setStoreLoading(true);
    try {
      const [liveProducts, liveCollections, liveCampaigns, liveSettings] =
        await Promise.all([
          fetchPublishedProducts(),
          fetchPublishedCollections(),
          fetchPublishedCampaigns(),
          fetchStoreSettings(),
        ]);

      if (liveProducts.length > 0) {
        const hasExpansion = liveProducts.some((p) => ARCHIVE_EXPANSION_IDS.has(p.id));
        const mergedProducts = hasExpansion
          ? liveProducts
          : [
              ...liveProducts,
              ...PRODUCTS.filter((p) => ARCHIVE_EXPANSION_IDS.has(p.id)),
            ];
        setProducts(mergedProducts);
        setIsLiveCatalog(true);
      } else {
        setProducts(PRODUCTS);
        setIsLiveCatalog(false);
      }

      if (liveCollections.length > 0) {
        setCollections(liveCollections);
      } else {
        setCollections(DEFAULT_COLLECTIONS);
      }

      if (liveCampaigns.length > 0) {
        setCampaigns(liveCampaigns);
      } else {
        setCampaigns(CAMPAIGNS.map((c) => ({ ...c, published: true })));
      }

      if (liveSettings) {
        setSettings({
          ...liveSettings,
          supportEmail:
            !liveSettings.supportEmail || liveSettings.supportEmail === 'concierge@vanta-archive.in'
              ? DEFAULT_STORE_SETTINGS.supportEmail
              : liveSettings.supportEmail,
          headquarters:
            !liveSettings.headquarters || liveSettings.headquarters === 'Mumbai, Maharashtra, India'
              ? DEFAULT_STORE_SETTINGS.headquarters
              : liveSettings.headquarters,
        });
      } else {
        setSettings(DEFAULT_STORE_SETTINGS);
      }
    } finally {
      setStoreLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStoreData();
  }, [refreshStoreData]);

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      collections,
      campaigns,
      settings,
      isLiveCatalog,
      storeLoading,
      refreshStoreData,
    }),
    [products, collections, campaigns, settings, isLiveCatalog, storeLoading, refreshStoreData]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
