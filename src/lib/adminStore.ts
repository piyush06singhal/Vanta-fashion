import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CAMPAIGNS, CampaignRecord } from '../data/campaigns';
import { PRODUCTS } from '../data/catalog';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_COLLECTIONS,
  DEFAULT_STORE_SETTINGS,
} from '../data/storeDefaults';
import {
  ActivityLogEntry,
  AdminUserRecord,
  GarmentSize,
  InventoryAdjustmentReason,
  InventoryLogEntry,
  OrderStatus,
  PreviewOrder,
  Product,
  PromotionRecord,
  StoreCollection,
  StoreSettings,
  UserProfile,
} from '../types';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { clip, formatStoreTimestamp, makeStoreId } from './storeHelpers';

export const ALLOWED_IMAGE_URL_REGEX =
  /^(?:\/src\/assets\/images\/[a-zA-Z0-9_\-.]+|https:\/\/.+)$/;

export function isValidImageUrl(url: string): boolean {
  return ALLOWED_IMAGE_URL_REGEX.test(url.trim());
}

export function sanitizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function sanitizePromoCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

const makeLogId = makeStoreId;
const formatTs = (val: unknown) => formatStoreTimestamp(val, { includeTime: true });

export function buildVariantKey(colorId: string, size: GarmentSize): string {
  return `${colorId}__${size}`;
}

export function deriveTotalStock(variantStock?: Record<string, number>): number {
  if (!variantStock) return 0;
  return Object.values(variantStock).reduce(
    (sum, n) => sum + (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0),
    0
  );
}

export function buildDefaultVariantStock(product: Product, unitsPerVariant = 0): Record<string, number> {
  const map: Record<string, number> = {};
  for (const color of product.colors) {
    for (const size of product.sizes) {
      map[buildVariantKey(color.id, size)] = unitsPerVariant;
    }
  }
  return map;
}

export function countLowStockProducts(
  products: Product[],
  defaultThreshold = DEFAULT_STORE_SETTINGS.lowStockDefaultThreshold
): number {
  return products.filter((p) => {
    if (p.status === 'archived' || !p.variantStock) return false;
    const threshold = p.lowStockThreshold ?? defaultThreshold;
    return Object.values(p.variantStock).some((qty) => qty <= threshold);
  }).length;
}

function getActorInfo(): { uid: string; email: string } {
  const user = auth.currentUser;
  if (!user) throw new Error('Administrator sign-in is required.');
  if (!user.emailVerified) {
    throw new Error('Verify your administrator email before modifying store data.');
  }
  return {
    uid: user.uid,
    email: user.email ?? 'admin@vanta',
  };
}

// === Admin Access Check ===
export async function checkIsAdmin(uid: string, email: string | null | undefined, emailVerified: boolean): Promise<{
  isAdmin: boolean;
  isSuperAdmin: boolean;
  role: 'super-admin' | 'manager' | 'staff' | null;
}> {
  if (!uid || !emailVerified) {
    return { isAdmin: false, isSuperAdmin: false, role: null };
  }
  if ((email ?? '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return { isAdmin: true, isSuperAdmin: true, role: 'super-admin' };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (snap.exists()) {
      const data = snap.data();
      if (data.active === true) {
        const role =
          data.role === 'super-admin' || data.role === 'manager' ? data.role : 'staff';
        return {
          isAdmin: true,
          isSuperAdmin: role === 'super-admin',
          role,
        };
      }
    }
  } catch {
    return { isAdmin: false, isSuperAdmin: false, role: null };
  }
  return { isAdmin: false, isSuperAdmin: false, role: null };
}

// === Activity Log ===
export async function writeActivityLog(entry: {
  action: string;
  entityType: ActivityLogEntry['entityType'];
  entityId: string;
  summary: string;
}): Promise<void> {
  try {
    const actor = getActorInfo();
    const id = makeLogId('act');
    await setDoc(doc(db, 'activity_logs', id), {
      id,
      action: clip(entry.action, 80),
      entityType: entry.entityType,
      entityId: clip(entry.entityId, 128),
      summary: clip(entry.summary, 300),
      actorUid: actor.uid,
      actorEmail: clip(actor.email, 160),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Activity log write skipped:', err);
  }
}

export async function fetchActivityLogs(maxCount = 100): Promise<ActivityLogEntry[]> {
  const path = 'activity_logs';
  try {
    const q = query(
      collection(db, 'activity_logs'),
      orderBy('createdAt', 'desc'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = formatTs(data.createdAt);
      return {
        id: String(data.id ?? d.id),
        action: String(data.action ?? ''),
        entityType: (data.entityType as ActivityLogEntry['entityType']) ?? 'product',
        entityId: String(data.entityId ?? ''),
        summary: String(data.summary ?? ''),
        actorUid: String(data.actorUid ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        createdAt: ts.label,
        createdAtMs: ts.ms,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// === Public Storefront Reads (with published constraint) ===
function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  const variantStock =
    data.variantStock && typeof data.variantStock === 'object'
      ? (data.variantStock as Record<string, number>)
      : undefined;
  const ts = formatTs(data.updatedAt);

  return {
    id: String(data.id ?? id),
    sku: String(data.sku ?? ''),
    index: String(data.index ?? '01'),
    name: String(data.name ?? ''),
    subtitle: String(data.subtitle ?? ''),
    category: (data.category as Product['category']) ?? 'outerwear',
    segment: Array.isArray(data.segment)
      ? (data.segment as Product['segment'])
      : ['unisex'],
    collection: String(data.collection ?? 'Archive 04'),
    editionNote: typeof data.editionNote === 'string' ? data.editionNote : undefined,
    priceInr: Number(data.priceInr ?? 0),
    gsm: String(data.gsm ?? ''),
    fabric: String(data.fabric ?? ''),
    fit: String(data.fit ?? ''),
    origin: String(data.origin ?? ''),
    description: String(data.description ?? ''),
    details: Array.isArray(data.details) ? (data.details as string[]) : [],
    care: Array.isArray(data.care) ? (data.care as string[]) : [],
    sizes: Array.isArray(data.sizes) ? (data.sizes as GarmentSize[]) : ['M'],
    sizeChart: Array.isArray(data.sizeChart)
      ? (data.sizeChart as Product['sizeChart'])
      : undefined,
    measurementNote:
      typeof data.measurementNote === 'string' ? data.measurementNote : undefined,
    colors: Array.isArray(data.colors) ? (data.colors as Product['colors']) : [],
    primaryImage: String(data.primaryImage ?? ''),
    hoverImage: String(data.hoverImage ?? data.primaryImage ?? ''),
    primaryObjectPosition:
      typeof data.primaryObjectPosition === 'string'
        ? data.primaryObjectPosition
        : '50% 18%',
    hoverObjectPosition:
      typeof data.hoverObjectPosition === 'string'
        ? data.hoverObjectPosition
        : '50% 18%',
    hoverScale: typeof data.hoverScale === 'number' ? data.hoverScale : undefined,
    hoverMonochrome:
      typeof data.hoverMonochrome === 'boolean' ? data.hoverMonochrome : undefined,
    isFeatured: Boolean(data.isFeatured),
    isNewArrival: Boolean(data.isNewArrival),
    views: Array.isArray(data.views) ? (data.views as Product['views']) : [],
    colorImages:
      data.colorImages && typeof data.colorImages === 'object'
        ? Object.fromEntries(
            Object.entries(data.colorImages as Record<string, unknown>).filter(
              (entry): entry is [string, string] =>
                typeof entry[0] === 'string' &&
                typeof entry[1] === 'string' &&
                isValidImageUrl(entry[1])
            )
          )
        : undefined,
    turntableFrames: Array.isArray(data.turntableFrames)
      ? data.turntableFrames.filter(
          (frame): frame is string => typeof frame === 'string' && isValidImageUrl(frame)
        )
      : undefined,
    status:
      data.status === 'draft' || data.status === 'archived'
        ? data.status
        : 'published',
    variantStock,
    inventoryTotal:
      typeof data.inventoryTotal === 'number'
        ? data.inventoryTotal
        : deriveTotalStock(variantStock),
    lowStockThreshold:
      typeof data.lowStockThreshold === 'number'
        ? data.lowStockThreshold
        : DEFAULT_STORE_SETTINGS.lowStockDefaultThreshold,
    collectionIds: Array.isArray(data.collectionIds)
      ? (data.collectionIds as string[])
      : undefined,
    updatedAt: ts.label,
  };
}

export async function fetchPublishedProducts(): Promise<Product[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('status', '==', 'published'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapProductDoc(d.id, d.data()))
      .sort((a, b) => Number(a.index) - Number(b.index));
  } catch {
    return [];
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, 'products'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapProductDoc(d.id, d.data()))
      .sort((a, b) => Number(a.index) - Number(b.index));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProductAdmin(product: Product): Promise<Product> {
  const actor = getActorInfo();
  const id = sanitizeSlug(product.id);
  if (!id || id.length < 2) throw new Error('Product ID must be at least 2 characters.');
  if (!isValidImageUrl(product.primaryImage) || !isValidImageUrl(product.hoverImage)) {
    throw new Error('Image paths must use HTTPS URLs or bundled /src/assets/images/ assets.');
  }
  if (!(Number(product.priceInr) > 0)) {
    throw new Error('Price must be greater than ₹0.');
  }

  const sanitizedColorImages =
    product.colorImages && typeof product.colorImages === 'object'
      ? Object.fromEntries(
          Object.entries(product.colorImages).filter(
            ([k, v]) => typeof k === 'string' && typeof v === 'string' && isValidImageUrl(v)
          )
        )
      : undefined;
  const sanitizedTurntableFrames = Array.isArray(product.turntableFrames)
    ? product.turntableFrames
        .filter((frame): frame is string => typeof frame === 'string' && isValidImageUrl(frame))
        .slice(0, 24)
    : undefined;

  const variantStock = product.variantStock ?? buildDefaultVariantStock(product, 0);
  const inventoryTotal = deriveTotalStock(variantStock);
  const payload = {
    id,
    sku: clip(product.sku, 64),
    index: clip(product.index || '99', 8),
    name: clip(product.name, 120),
    subtitle: clip(product.subtitle, 160),
    category: product.category,
    segment: product.segment.slice(0, 3),
    collection: clip(product.collection || 'Archive 04', 80),
    ...(product.editionNote ? { editionNote: clip(product.editionNote, 60) } : {}),
    priceInr: Math.round(Number(product.priceInr)),
    gsm: clip(product.gsm, 40),
    fabric: clip(product.fabric, 140),
    fit: clip(product.fit, 140),
    origin: clip(product.origin, 140),
    description: clip(product.description, 800),
    details: product.details.slice(0, 20).map((d) => clip(d, 200)).filter(Boolean),
    care: product.care.slice(0, 12).map((c) => clip(c, 120)).filter(Boolean),
    sizes: product.sizes.slice(0, 10),
    ...(Array.isArray(product.sizeChart) && product.sizeChart.length > 0
      ? { sizeChart: product.sizeChart.slice(0, 12) }
      : {}),
    ...(product.measurementNote
      ? { measurementNote: clip(product.measurementNote, 300) }
      : {}),
    colors: product.colors.slice(0, 10),
    primaryImage: product.primaryImage.trim().slice(0, 500),
    hoverImage: product.hoverImage.trim().slice(0, 500),
    primaryObjectPosition: product.primaryObjectPosition ?? '50% 18%',
    hoverObjectPosition: product.hoverObjectPosition ?? '50% 18%',
    ...(typeof product.hoverScale === 'number' ? { hoverScale: product.hoverScale } : {}),
    ...(typeof product.hoverMonochrome === 'boolean'
      ? { hoverMonochrome: product.hoverMonochrome }
      : {}),
    isFeatured: Boolean(product.isFeatured),
    isNewArrival: Boolean(product.isNewArrival),
    views: (product.views.length > 0
      ? product.views
      : [
          {
            label: 'Front',
            src: product.primaryImage.trim(),
            objectPosition: product.primaryObjectPosition ?? '50% 18%',
          },
        ]
    ).slice(0, 10),
    ...(sanitizedColorImages && Object.keys(sanitizedColorImages).length > 0
      ? { colorImages: sanitizedColorImages }
      : {}),
    ...(sanitizedTurntableFrames && sanitizedTurntableFrames.length > 0
      ? { turntableFrames: sanitizedTurntableFrames }
      : {}),
    status: product.status ?? 'published',
    variantStock,
    inventoryTotal,
    lowStockThreshold: Math.max(
      0,
      Math.floor(product.lowStockThreshold ?? DEFAULT_STORE_SETTINGS.lowStockDefaultThreshold)
    ),
    ...(product.collectionIds ? { collectionIds: product.collectionIds.slice(0, 20) } : {}),
    updatedAt: serverTimestamp(),
  };

  const path = `products/${id}`;
  try {
    await setDoc(doc(db, 'products', id), payload);
    await writeActivityLog({
      action: 'product.save',
      entityType: 'product',
      entityId: id,
      summary: `Saved ${payload.name} (${payload.sku}) — status: ${payload.status}, ₹${payload.priceInr} (${actor.email})`,
    });
    return { ...product, id, variantStock, inventoryTotal };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductAdmin(productId: string, productName: string): Promise<void> {
  getActorInfo();
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
    await writeActivityLog({
      action: 'product.delete',
      entityType: 'product',
      entityId: productId,
      summary: `Deleted product ${productName} (${productId})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === Collections ===
function mapCollectionDoc(id: string, data: Record<string, unknown>): StoreCollection {
  const ts = formatTs(data.updatedAt);
  return {
    id: String(data.id ?? id),
    slug: String(data.slug ?? id),
    name: String(data.name ?? ''),
    season: String(data.season ?? ''),
    description: String(data.description ?? ''),
    heroImage: String(data.heroImage ?? ''),
    productIds: Array.isArray(data.productIds) ? (data.productIds as string[]) : [],
    sortOrder: Number(data.sortOrder ?? 0),
    published: Boolean(data.published),
    updatedAt: ts.label,
  };
}

export async function fetchPublishedCollections(): Promise<StoreCollection[]> {
  try {
    const q = query(
      collection(db, 'collections'),
      where('published', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCollectionDoc(d.id, d.data()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return [];
  }
}

export async function fetchAllCollectionsAdmin(): Promise<StoreCollection[]> {
  const path = 'collections';
  try {
    const q = query(collection(db, 'collections'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCollectionDoc(d.id, d.data()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCollectionAdmin(col: StoreCollection): Promise<StoreCollection> {
  getActorInfo();
  const id = sanitizeSlug(col.id || col.slug || col.name);
  if (!id) throw new Error('Valid collection ID or slug is required.');
  if (!isValidImageUrl(col.heroImage)) {
    throw new Error('Collection image must use HTTPS URL or bundled /src/assets/images/ asset.');
  }

  const payload = {
    id,
    slug: sanitizeSlug(col.slug || id),
    name: clip(col.name, 100),
    season: clip(col.season, 60),
    description: clip(col.description, 600),
    heroImage: col.heroImage.trim().slice(0, 500),
    productIds: Array.from(new Set(col.productIds)).slice(0, 100),
    sortOrder: Math.max(0, Math.min(9999, Math.round(col.sortOrder))),
    published: Boolean(col.published),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'collections', id), payload);
    await writeActivityLog({
      action: 'collection.save',
      entityType: 'collection',
      entityId: id,
      summary: `Saved collection "${payload.name}" (${payload.published ? 'published' : 'hidden'}, ${payload.productIds.length} products)`,
    });
    return { ...col, ...payload, updatedAt: new Date().toLocaleDateString('en-IN') };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `collections/${id}`);
  }
}

export async function deleteCollectionAdmin(id: string, name: string): Promise<void> {
  getActorInfo();
  try {
    await deleteDoc(doc(db, 'collections', id));
    await writeActivityLog({
      action: 'collection.delete',
      entityType: 'collection',
      entityId: id,
      summary: `Deleted collection "${name}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `collections/${id}`);
  }
}

// === Campaigns ===
function mapCampaignDoc(id: string, data: Record<string, unknown>): CampaignRecord {
  return {
    slug: String(data.slug ?? id),
    number: String(data.number ?? '01'),
    season: String(data.season ?? ''),
    title: String(data.title ?? ''),
    subtitle: String(data.subtitle ?? ''),
    summary: String(data.summary ?? ''),
    heroImage: String(data.heroImage ?? ''),
    heroObjectPosition: String(data.heroObjectPosition ?? '50% 45%'),
    coverAspect: data.coverAspect === 'tall' ? 'tall' : 'wide',
    theme: data.theme === 'light' ? 'light' : 'dark',
    location: String(data.location ?? ''),
    productIds: Array.isArray(data.productIds) ? (data.productIds as string[]) : [],
    plates: Array.isArray(data.plates) ? (data.plates as CampaignRecord['plates']) : [],
    published: data.published !== false,
  };
}

export async function fetchPublishedCampaigns(): Promise<CampaignRecord[]> {
  try {
    const q = query(
      collection(db, 'campaigns'),
      where('published', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCampaignDoc(d.id, d.data()))
      .sort((a, b) => Number(b.number) - Number(a.number));
  } catch {
    return [];
  }
}

export async function fetchAllCampaignsAdmin(): Promise<CampaignRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'campaigns'), limit(30)));
    return snap.docs
      .map((d) => mapCampaignDoc(d.id, d.data()))
      .sort((a, b) => Number(b.number) - Number(a.number));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'campaigns');
  }
}

export async function saveCampaignAdmin(campaign: CampaignRecord): Promise<CampaignRecord> {
  getActorInfo();
  const slug = sanitizeSlug(campaign.slug || campaign.title);
  if (!slug) throw new Error('Valid campaign slug is required.');
  if (!isValidImageUrl(campaign.heroImage)) {
    throw new Error('Campaign hero image must use HTTPS URL or bundled /src/assets/images/ asset.');
  }

  const payload = {
    slug,
    number: clip(campaign.number, 10),
    season: clip(campaign.season, 80),
    title: clip(campaign.title, 120),
    subtitle: clip(campaign.subtitle, 240),
    summary: clip(campaign.summary, 1000),
    heroImage: campaign.heroImage.trim().slice(0, 500),
    heroObjectPosition: clip(campaign.heroObjectPosition || '50% 45%', 40),
    coverAspect: (campaign.coverAspect === 'tall' ? 'tall' : 'wide') as 'tall' | 'wide',
    theme: (campaign.theme === 'light' ? 'light' : 'dark') as 'light' | 'dark',
    location: clip(campaign.location, 120),
    productIds: Array.from(new Set(campaign.productIds)).slice(0, 50),
    plates: campaign.plates.slice(0, 20),
    published: campaign.published !== false,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'campaigns', slug), payload);
    await writeActivityLog({
      action: 'campaign.save',
      entityType: 'campaign',
      entityId: slug,
      summary: `Saved campaign "${payload.title}" (${payload.published ? 'published' : 'hidden'})`,
    });
    return {
      ...campaign,
      ...payload,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `campaigns/${slug}`);
  }
}

// === Inventory Adjustments (Atomic Transaction + Immutable Ledger) ===
export async function adjustVariantInventory(params: {
  productId: string;
  colorId: string;
  size: GarmentSize;
  delta: number;
  reason: InventoryAdjustmentReason;
  note?: string;
}): Promise<{ previousStock: number; newStock: number; inventoryTotal: number }> {
  const actor = getActorInfo();
  if (!Number.isFinite(params.delta) || params.delta === 0) {
    throw new Error('Adjustment delta must be a non-zero integer.');
  }
  const delta = Math.round(params.delta);
  const variantKey = buildVariantKey(params.colorId, params.size);
  const productRef = doc(db, 'products', params.productId);
  const logId = makeLogId('inv');
  const logRef = doc(db, 'inventory_logs', logId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) {
        throw new Error('Product document does not exist in Firestore yet. Seed catalog first.');
      }
      const data = snap.data();
      const stockMap: Record<string, number> =
        data.variantStock && typeof data.variantStock === 'object'
          ? { ...(data.variantStock as Record<string, number>) }
          : {};
      const previousStock = Math.max(0, Math.floor(Number(stockMap[variantKey] ?? 0)));
      const newStock = previousStock + delta;
      if (newStock < 0) {
        throw new Error(
          `Adjustment blocked: resulting stock (${newStock}) cannot be negative.`
        );
      }

      stockMap[variantKey] = newStock;
      const inventoryTotal = deriveTotalStock(stockMap);

      tx.update(productRef, {
        variantStock: stockMap,
        inventoryTotal,
        updatedAt: serverTimestamp(),
      });

      tx.set(logRef, {
        id: logId,
        productId: params.productId,
        sku: String(data.sku ?? ''),
        productName: String(data.name ?? ''),
        variantKey,
        colorId: params.colorId,
        size: params.size,
        previousStock,
        delta,
        newStock,
        reason: params.reason,
        ...(params.note ? { note: clip(params.note, 240) } : {}),
        actorUid: actor.uid,
        actorEmail: clip(actor.email, 160),
        createdAt: serverTimestamp(),
      });

      return {
        previousStock,
        newStock,
        inventoryTotal,
        productName: String(data.name ?? ''),
      };
    });

    await writeActivityLog({
      action: 'inventory.adjust',
      entityType: 'inventory',
      entityId: params.productId,
      summary: `${result.productName} [${params.colorId}/${params.size}]: ${result.previousStock} → ${result.newStock} (${params.reason})`,
    });

    return {
      previousStock: result.previousStock,
      newStock: result.newStock,
      inventoryTotal: result.inventoryTotal,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Adjustment blocked')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `products/${params.productId}`);
  }
}

export async function fetchInventoryLogs(maxCount = 100): Promise<InventoryLogEntry[]> {
  try {
    const q = query(
      collection(db, 'inventory_logs'),
      orderBy('createdAt', 'desc'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = formatTs(data.createdAt);
      return {
        id: String(data.id ?? d.id),
        productId: String(data.productId ?? ''),
        sku: String(data.sku ?? ''),
        productName: String(data.productName ?? ''),
        variantKey: String(data.variantKey ?? ''),
        colorId: String(data.colorId ?? ''),
        size: (data.size as GarmentSize) ?? 'M',
        previousStock: Number(data.previousStock ?? 0),
        delta: Number(data.delta ?? 0),
        newStock: Number(data.newStock ?? 0),
        reason: (data.reason as InventoryAdjustmentReason) ?? 'audit-correction',
        note: typeof data.note === 'string' ? data.note : undefined,
        actorUid: String(data.actorUid ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        createdAt: ts.label,
        createdAtMs: ts.ms,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inventory_logs');
  }
}

// === Orders (Admin Collection-Group Read + Status Update) ===
function mapAdminOrderDoc(id: string, data: Record<string, unknown>): PreviewOrder {
  const validStatuses: OrderStatus[] = [
    'placed',
    'confirmed',
    'processing',
    'shipped',
    'out-for-delivery',
    'delivered',
    'cancelled',
  ];
  const rawStatus = String(data.status ?? 'placed');
  const orderStatus: OrderStatus = validStatuses.includes(rawStatus as OrderStatus)
    ? (rawStatus as OrderStatus)
    : 'placed';
  const createdTs = formatTs(data.createdAt);
  const updatedTs = formatTs(data.updatedAt);

  return {
    orderRef: String(data.orderRef ?? id),
    userId: String(data.userId ?? ''),
    createdAt: String(data.createdDateDisplay ?? createdTs.label),
    createdAtMs:
      typeof data.createdAtMs === 'number' && Number.isFinite(data.createdAtMs)
        ? data.createdAtMs
        : createdTs.ms,
    updatedAt: updatedTs.label,
    itemsCount: Number(data.itemsCount ?? 0),
    totalInr: Number(data.totalInr ?? 0),
    subtotalInr: Number(data.subtotalInr ?? data.totalInr ?? 0),
    shippingInr: Number(data.shippingInr ?? 0),
    discountInr: Number(data.discountInr ?? 0),
    promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
    orderStatus,
    status: orderStatus,
    deliveryMethod: data.deliveryMethod === 'express' ? 'express' : 'standard',
    deliveryLabel: String(data.deliveryLabel ?? 'Standard Courier'),
    deliveryEstimate: String(data.deliveryEstimate ?? ''),
    paymentMethod:
      data.paymentMethod === 'card' || data.paymentMethod === 'cod'
        ? data.paymentMethod
        : 'upi',
    paymentLabel: String(data.paymentLabel ?? ''),
    paymentStatusLabel: String(
      data.paymentStatusLabel ?? 'Demonstration / Unpaid — No Real Payment Processed'
    ),
    razorpayOrderId: typeof data.razorpayOrderId === 'string' ? data.razorpayOrderId : undefined,
    razorpayPaymentId: typeof data.razorpayPaymentId === 'string' ? data.razorpayPaymentId : undefined,
    refundId: typeof data.refundId === 'string' ? data.refundId : undefined,
    giftCardCode: typeof data.giftCardCode === 'string' ? data.giftCardCode : undefined,
    giftCardAppliedInr:
      typeof data.giftCardAppliedInr === 'number' ? data.giftCardAppliedInr : undefined,
    loyaltyPointsApplied:
      typeof data.loyaltyPointsApplied === 'number' ? data.loyaltyPointsApplied : undefined,
    loyaltyDiscountInr:
      typeof data.loyaltyDiscountInr === 'number' ? data.loyaltyDiscountInr : undefined,
    customerName: String(data.customerName ?? ''),
    email: String(data.email ?? ''),
    phone: String(data.phone ?? ''),
    shippingAddress: data.shippingAddress as PreviewOrder['shippingAddress'],
    items: Array.isArray(data.items) ? (data.items as PreviewOrder['items']) : [],
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : undefined,
    trackingCarrier:
      typeof data.trackingCarrier === 'string' ? data.trackingCarrier : undefined,
    trackingNumber:
      typeof data.trackingNumber === 'string' ? data.trackingNumber : undefined,
  };
}

export async function fetchAllOrdersAdmin(maxCount = 200): Promise<PreviewOrder[]> {
  try {
    const q = query(collectionGroup(db, 'orders'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapAdminOrderDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders (collectionGroup)');
  }
}

export async function updateOrderStatusAdmin(params: {
  userId: string;
  orderRef: string;
  status: OrderStatus;
  trackingCarrier?: string;
  trackingNumber?: string;
  adminNotes?: string;
  paymentStatusLabel?: string;
  refundId?: string;
}): Promise<void> {
  getActorInfo();
  const path = `users/${params.userId}/orders/${params.orderRef}`;
  const patch: Record<string, unknown> = {
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (params.trackingCarrier !== undefined) {
    patch.trackingCarrier = clip(params.trackingCarrier, 80);
  }
  if (params.trackingNumber !== undefined) {
    patch.trackingNumber = clip(params.trackingNumber, 80);
  }
  if (params.adminNotes !== undefined) {
    patch.adminNotes = clip(params.adminNotes, 500);
  }
  if (params.paymentStatusLabel !== undefined) {
    patch.paymentStatusLabel = clip(params.paymentStatusLabel, 120);
  }
  if (params.refundId !== undefined) {
    patch.refundId = clip(params.refundId, 64);
  }

  try {
    await updateDoc(doc(db, 'users', params.userId, 'orders', params.orderRef), patch);
    await writeActivityLog({
      action: 'order.update',
      entityType: 'order',
      entityId: params.orderRef,
      summary: `Order ${params.orderRef} updated to "${params.status}"${
        params.trackingNumber ? ` (tracking: ${params.trackingNumber})` : ''
      }`,
    });
    // Emit honest in-app notification for order status or manual tracking entry
    try {
      const notifId = makeLogId('ntf');
      const hasTracking = Boolean(params.trackingNumber?.trim());
      await setDoc(doc(db, 'users', params.userId, 'notifications', notifId), {
        id: notifId,
        userId: params.userId,
        category: hasTracking ? 'shipping' : 'order',
        title: hasTracking ? `Shipping Update · ${params.orderRef}` : `Order ${params.status}`,
        message: hasTracking
          ? `Order ${params.orderRef} is marked ${params.status}. Manual tracking: ${
              params.trackingCarrier ? `${params.trackingCarrier} — ` : ''
            }${params.trackingNumber}.`
          : `Order ${params.orderRef} status updated to ${params.status}.`,
        linkHash: `#account/orders/${params.orderRef}`,
        channel: 'in-app',
        emailDeliveryStatus: 'not-applicable',
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking notification write
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// === Customers ===
export async function fetchAllCustomersAdmin(maxCount = 200): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(maxCount)));
    return snap.docs.map((d) => {
      const data = d.data();
      const createdTs = formatTs(data.createdAt);
      const updatedTs = formatTs(data.updatedAt);
      return {
        uid: String(data.uid ?? d.id),
        fullName: String(data.fullName ?? 'VANTA Client'),
        email: String(data.email ?? ''),
        phone: typeof data.phone === 'string' ? data.phone : '',
        defaultAddressId:
          typeof data.defaultAddressId === 'string' ? data.defaultAddressId : undefined,
        marketingConsent: Boolean(data.marketingConsent),
        notificationPreferences:
          data.notificationPreferences && typeof data.notificationPreferences === 'object'
            ? (data.notificationPreferences as UserProfile['notificationPreferences'])
            : undefined,
        referralCode: typeof data.referralCode === 'string' ? data.referralCode : undefined,
        createdAt: createdTs.label,
        updatedAt: updatedTs.label,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

// === Promotions (single-code public lookup + admin CRUD) ===
function mapPromoDoc(code: string, data: Record<string, unknown>): PromotionRecord {
  const ts = formatTs(data.updatedAt);
  return {
    code: String(data.code ?? code),
    label: String(data.label ?? ''),
    discountType: data.discountType === 'fixed' ? 'fixed' : 'percent',
    discountValue: Number(data.discountValue ?? 0),
    minOrderInr: Number(data.minOrderInr ?? 0),
    maxDiscountInr:
      typeof data.maxDiscountInr === 'number' ? data.maxDiscountInr : undefined,
    maxUses: typeof data.maxUses === 'number' ? data.maxUses : undefined,
    usedCount: Number(data.usedCount ?? 0),
    startsAt: typeof data.startsAt === 'string' ? data.startsAt : undefined,
    expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
    productIds: Array.isArray(data.productIds) ? (data.productIds as string[]) : undefined,
    collectionIds: Array.isArray(data.collectionIds) ? (data.collectionIds as string[]) : undefined,
    customerEligibility: (['all', 'new', 'returning'].includes(String(data.customerEligibility))
      ? data.customerEligibility
      : 'all') as PromotionRecord['customerEligibility'],
    stackable: Boolean(data.stackable),
    campaignStatus: (['draft', 'scheduled', 'active', 'paused', 'expired'].includes(
      String(data.campaignStatus)
    )
      ? data.campaignStatus
      : undefined) as PromotionRecord['campaignStatus'],
    active: Boolean(data.active),
    updatedAt: ts.label,
  };
}

export async function lookupPromotionCode(rawCode: string): Promise<PromotionRecord | null> {
  const code = sanitizePromoCode(rawCode);
  if (code.length < 3) return null;
  try {
    const snap = await getDoc(doc(db, 'promotions', code));
    if (!snap.exists()) return null;
    return mapPromoDoc(snap.id, snap.data());
  } catch {
    return null;
  }
}

export async function fetchAllPromotionsAdmin(): Promise<PromotionRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'promotions'), limit(100)));
    return snap.docs.map((d) => mapPromoDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'promotions');
  }
}

export async function savePromotionAdmin(promo: PromotionRecord): Promise<PromotionRecord> {
  getActorInfo();
  const code = sanitizePromoCode(promo.code);
  if (code.length < 3) throw new Error('Promotion code must be at least 3 characters.');
  if (promo.discountType === 'percent' && (promo.discountValue <= 0 || promo.discountValue > 90)) {
    throw new Error('Percentage discounts must be between 1% and 90%.');
  }
  if (promo.discountType === 'fixed' && promo.discountValue <= 0) {
    throw new Error('Fixed discount must be greater than ₹0.');
  }

  const payload = {
    code,
    label: clip(promo.label, 120),
    discountType: promo.discountType,
    discountValue: Number(promo.discountValue),
    minOrderInr: Math.max(0, Math.round(Number(promo.minOrderInr || 0))),
    ...(promo.maxDiscountInr && promo.maxDiscountInr > 0
      ? { maxDiscountInr: Math.round(promo.maxDiscountInr) }
      : {}),
    ...(promo.maxUses && promo.maxUses >= 1
      ? { maxUses: Math.round(promo.maxUses) }
      : {}),
    usedCount: Math.max(0, Math.round(promo.usedCount || 0)),
    ...(promo.startsAt ? { startsAt: clip(promo.startsAt, 40) } : {}),
    ...(promo.expiresAt ? { expiresAt: clip(promo.expiresAt, 40) } : {}),
    ...(Array.isArray(promo.productIds) && promo.productIds.length > 0
      ? { productIds: Array.from(new Set(promo.productIds)).slice(0, 100) }
      : {}),
    ...(Array.isArray(promo.collectionIds) && promo.collectionIds.length > 0
      ? { collectionIds: Array.from(new Set(promo.collectionIds)).slice(0, 50) }
      : {}),
    ...(promo.customerEligibility ? { customerEligibility: promo.customerEligibility } : {}),
    ...(typeof promo.stackable === 'boolean' ? { stackable: promo.stackable } : {}),
    ...(promo.campaignStatus ? { campaignStatus: promo.campaignStatus } : {}),
    active: Boolean(promo.active),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'promotions', code), payload);
    await writeActivityLog({
      action: 'promotion.save',
      entityType: 'promotion',
      entityId: code,
      summary: `Saved promo ${code} (${payload.discountType === 'percent' ? `${payload.discountValue}%` : `₹${payload.discountValue}`}, ${payload.active ? 'active' : 'inactive'})`,
    });
    return { ...promo, ...payload, updatedAt: new Date().toLocaleDateString('en-IN') };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `promotions/${code}`);
  }
}

export async function deletePromotionAdmin(code: string): Promise<void> {
  getActorInfo();
  try {
    await deleteDoc(doc(db, 'promotions', code));
    await writeActivityLog({
      action: 'promotion.delete',
      entityType: 'promotion',
      entityId: code,
      summary: `Deleted promotion code ${code}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promotions/${code}`);
  }
}

// === Store Settings ===
export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'store_settings', 'public'));
    if (!snap.exists()) return null;
    const d = snap.data();
    const ts = formatTs(d.updatedAt);
    return {
      storeName: String(d.storeName ?? DEFAULT_STORE_SETTINGS.storeName),
      tagline: String(d.tagline ?? DEFAULT_STORE_SETTINGS.tagline),
      supportEmail: String(d.supportEmail ?? DEFAULT_STORE_SETTINGS.supportEmail),
      headquarters: String(d.headquarters ?? DEFAULT_STORE_SETTINGS.headquarters),
      currency: 'INR',
      freeShippingThresholdInr: Number(
        d.freeShippingThresholdInr ?? DEFAULT_STORE_SETTINGS.freeShippingThresholdInr
      ),
      standardShippingInr: Number(
        d.standardShippingInr ?? DEFAULT_STORE_SETTINGS.standardShippingInr
      ),
      expressShippingInr: Number(
        d.expressShippingInr ?? DEFAULT_STORE_SETTINGS.expressShippingInr
      ),
      taxRatePercent: Number(d.taxRatePercent ?? DEFAULT_STORE_SETTINGS.taxRatePercent),
      taxInclusive: Boolean(d.taxInclusive ?? DEFAULT_STORE_SETTINGS.taxInclusive),
      lowStockDefaultThreshold: Number(
        d.lowStockDefaultThreshold ?? DEFAULT_STORE_SETTINGS.lowStockDefaultThreshold
      ),
      legalEntityName: typeof d.legalEntityName === 'string' ? d.legalEntityName : undefined,
      gstin: typeof d.gstin === 'string' ? d.gstin : undefined,
      grievanceOfficerName:
        typeof d.grievanceOfficerName === 'string' ? d.grievanceOfficerName : undefined,
      grievanceOfficerEmail:
        typeof d.grievanceOfficerEmail === 'string' ? d.grievanceOfficerEmail : undefined,
      supportPhone: typeof d.supportPhone === 'string' ? d.supportPhone : undefined,
      businessHours: typeof d.businessHours === 'string' ? d.businessHours : undefined,
      instagramUrl: typeof d.instagramUrl === 'string' ? d.instagramUrl : undefined,
      returnWindowDays:
        typeof d.returnWindowDays === 'number' ? d.returnWindowDays : undefined,
      updatedAt: ts.label,
    };
  } catch {
    return null;
  }
}

export async function saveStoreSettingsAdmin(settings: StoreSettings): Promise<StoreSettings> {
  getActorInfo();
  const legalEntityName = clip(settings.legalEntityName ?? '', 140);
  const gstin = clip((settings.gstin ?? '').toUpperCase(), 20);
  const grievanceOfficerName = clip(settings.grievanceOfficerName ?? '', 100);
  const grievanceOfficerEmail = clip(settings.grievanceOfficerEmail ?? '', 160);
  const supportPhone = clip(settings.supportPhone ?? '', 30);
  const businessHours = clip(settings.businessHours ?? '', 120);
  const instagramUrl = clip(settings.instagramUrl ?? '', 200);
  const returnWindowDays =
    typeof settings.returnWindowDays === 'number' && Number.isFinite(settings.returnWindowDays)
      ? Math.max(0, Math.min(90, Math.round(settings.returnWindowDays)))
      : undefined;

  if (instagramUrl && !instagramUrl.startsWith('https://')) {
    throw new Error('Instagram URL must start with https:// (leave blank if unverified).');
  }
  if (grievanceOfficerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(grievanceOfficerEmail)) {
    throw new Error('Grievance Officer email must be a valid email address (or leave blank).');
  }

  const payload: Record<string, unknown> = {
    storeName: clip(settings.storeName, 80) || 'VANTA',
    tagline: clip(settings.tagline, 140),
    supportEmail: clip(settings.supportEmail, 160),
    headquarters: clip(settings.headquarters, 140),
    currency: 'INR' as const,
    freeShippingThresholdInr: Math.max(0, Math.round(settings.freeShippingThresholdInr)),
    standardShippingInr: Math.max(0, Math.round(settings.standardShippingInr)),
    expressShippingInr: Math.max(0, Math.round(settings.expressShippingInr)),
    taxRatePercent: Math.max(0, Math.min(40, Number(settings.taxRatePercent))),
    taxInclusive: Boolean(settings.taxInclusive),
    lowStockDefaultThreshold: Math.max(
      0,
      Math.min(500, Math.round(settings.lowStockDefaultThreshold))
    ),
    updatedAt: serverTimestamp(),
  };

  if (legalEntityName) payload.legalEntityName = legalEntityName;
  if (gstin) payload.gstin = gstin;
  if (grievanceOfficerName) payload.grievanceOfficerName = grievanceOfficerName;
  if (grievanceOfficerEmail) payload.grievanceOfficerEmail = grievanceOfficerEmail;
  if (supportPhone) payload.supportPhone = supportPhone;
  if (businessHours) payload.businessHours = businessHours;
  if (instagramUrl) payload.instagramUrl = instagramUrl;
  if (returnWindowDays !== undefined) payload.returnWindowDays = returnWindowDays;

  try {
    await setDoc(doc(db, 'store_settings', 'public'), payload);
    await writeActivityLog({
      action: 'settings.save',
      entityType: 'settings',
      entityId: 'public',
      summary: `Updated store settings (Free ship ≥ ₹${payload.freeShippingThresholdInr}, Standard ₹${payload.standardShippingInr}, Express ₹${payload.expressShippingInr})`,
    });
    return {
      storeName: String(payload.storeName),
      tagline: String(payload.tagline),
      supportEmail: String(payload.supportEmail),
      headquarters: String(payload.headquarters),
      currency: 'INR',
      freeShippingThresholdInr: Number(payload.freeShippingThresholdInr),
      standardShippingInr: Number(payload.standardShippingInr),
      expressShippingInr: Number(payload.expressShippingInr),
      taxRatePercent: Number(payload.taxRatePercent),
      taxInclusive: Boolean(payload.taxInclusive),
      lowStockDefaultThreshold: Number(payload.lowStockDefaultThreshold),
      legalEntityName: legalEntityName || undefined,
      gstin: gstin || undefined,
      grievanceOfficerName: grievanceOfficerName || undefined,
      grievanceOfficerEmail: grievanceOfficerEmail || undefined,
      supportPhone: supportPhone || undefined,
      businessHours: businessHours || undefined,
      instagramUrl: instagramUrl || undefined,
      returnWindowDays,
      updatedAt: new Date().toLocaleDateString('en-IN'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'store_settings/public');
  }
}

// === Admin Team Management (Super-Admin Only) ===
export async function fetchAdminUsers(): Promise<AdminUserRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = formatTs(data.updatedAt);
      return {
        uid: String(data.uid ?? d.id),
        email: String(data.email ?? ''),
        fullName: String(data.fullName ?? ''),
        role:
          data.role === 'super-admin' || data.role === 'manager' ? data.role : 'staff',
        active: Boolean(data.active),
        addedBy: typeof data.addedBy === 'string' ? data.addedBy : undefined,
        updatedAt: ts.label,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function saveAdminUser(record: AdminUserRecord): Promise<void> {
  const actor = getActorInfo();
  const uid = clip(record.uid, 128);
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: clip(record.email, 160),
      fullName: clip(record.fullName, 100),
      role: record.role,
      active: Boolean(record.active),
      addedBy: actor.email,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'admin.save',
      entityType: 'admin',
      entityId: uid,
      summary: `Set admin access for ${record.email} (${record.role}, ${record.active ? 'active' : 'revoked'})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function removeAdminUser(uid: string, email: string): Promise<void> {
  getActorInfo();
  try {
    await deleteDoc(doc(db, 'admins', uid));
    await writeActivityLog({
      action: 'admin.delete',
      entityType: 'admin',
      entityId: uid,
      summary: `Removed admin record for ${email}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

// === Explicit One-Click Baseline Catalog Seed (Guarded, <= 10 docs/collection) ===
export async function seedBaselineStoreToFirestore(): Promise<{
  productsSeeded: number;
  collectionsSeeded: number;
  campaignsSeeded: number;
}> {
  const actor = getActorInfo();
  const batch = writeBatch(db);

  for (const p of PRODUCTS) {
    const stockMap = buildDefaultVariantStock(p, 12);
    batch.set(doc(db, 'products', p.id), {
      ...p,
      status: 'published',
      variantStock: stockMap,
      inventoryTotal: deriveTotalStock(stockMap),
      lowStockThreshold: DEFAULT_STORE_SETTINGS.lowStockDefaultThreshold,
      updatedAt: serverTimestamp(),
    });
  }

  for (const c of DEFAULT_COLLECTIONS) {
    batch.set(doc(db, 'collections', c.id), {
      ...c,
      updatedAt: serverTimestamp(),
    });
  }

  for (const camp of CAMPAIGNS) {
    batch.set(doc(db, 'campaigns', camp.slug), {
      ...camp,
      published: true,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'store_settings', 'public'), {
    ...DEFAULT_STORE_SETTINGS,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();

  await writeActivityLog({
    action: 'seed.baseline',
    entityType: 'seed',
    entityId: 'baseline',
    summary: `Seeded ${PRODUCTS.length} products, ${DEFAULT_COLLECTIONS.length} collections, ${CAMPAIGNS.length} campaigns, and store settings (${actor.email})`,
  });

  return {
    productsSeeded: PRODUCTS.length,
    collectionsSeeded: DEFAULT_COLLECTIONS.length,
    campaignsSeeded: CAMPAIGNS.length,
  };
}

export async function seedMissingBaselineStoreToFirestore(): Promise<{
  productsAdded: number;
  collectionsUpdated: number;
  campaignsUpdated: number;
}> {
  const actor = getActorInfo();
  const [existingProds, existingCols, existingCamps] = await Promise.all([
    fetchAllProductsAdmin().catch(() => [] as Product[]),
    fetchAllCollectionsAdmin().catch(() => [] as StoreCollection[]),
    fetchAllCampaignsAdmin().catch(() => [] as CampaignRecord[]),
  ]);

  const existingProdIds = new Set(existingProds.map((p) => p.id));
  const existingColIds = new Set(existingCols.map((c) => c.id));
  const existingCampSlugs = new Set(existingCamps.map((c) => c.slug));

  const missingProducts = PRODUCTS.filter((p) => !existingProdIds.has(p.id));
  const missingCollections = DEFAULT_COLLECTIONS.filter((c) => !existingColIds.has(c.id));
  const missingCampaigns = CAMPAIGNS.filter((c) => !existingCampSlugs.has(c.slug));

  if (
    missingProducts.length === 0 &&
    missingCollections.length === 0 &&
    missingCampaigns.length === 0
  ) {
    return { productsAdded: 0, collectionsUpdated: 0, campaignsUpdated: 0 };
  }

  const batch = writeBatch(db);

  for (const p of missingProducts) {
    const stockMap = buildDefaultVariantStock(p, 12);
    batch.set(doc(db, 'products', p.id), {
      ...p,
      status: 'published',
      variantStock: stockMap,
      inventoryTotal: deriveTotalStock(stockMap),
      lowStockThreshold: DEFAULT_STORE_SETTINGS.lowStockDefaultThreshold,
      updatedAt: serverTimestamp(),
    });
  }

  for (const c of missingCollections) {
    batch.set(doc(db, 'collections', c.id), {
      ...c,
      updatedAt: serverTimestamp(),
    });
  }

  for (const camp of missingCampaigns) {
    batch.set(doc(db, 'campaigns', camp.slug), {
      ...camp,
      published: true,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();

  await writeActivityLog({
    action: 'seed.sync_missing',
    entityType: 'seed',
    entityId: 'baseline-sync',
    summary: `Synced ${missingProducts.length} new products, ${missingCollections.length} collections, and ${missingCampaigns.length} campaigns (${actor.email})`,
  });

  return {
    productsAdded: missingProducts.length,
    collectionsUpdated: missingCollections.length,
    campaignsUpdated: missingCampaigns.length,
  };
}
