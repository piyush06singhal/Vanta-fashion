import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AbandonedCartRecord,
  ActivityLogEntry,
  BagItem,
  CartRecoveryCampaign,
  GiftCardRecord,
  GiftCardStatus,
  GiftCardTransaction,
  LoyaltyAccount,
  LoyaltyReward,
  LoyaltyRuleConfig,
  LoyaltyTransaction,
  LoyaltyTransactionType,
  NotificationCategory,
  NotificationPreferences,
  NotificationRecord,
  ProductReview,
  ReferralCodeRecord,
  ReferralRecord,
  ReferralRuleConfig,
  ReferralStatus,
  ReviewStatus,
} from '../types';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { clip, formatStoreTimestamp, makeStoreId } from './storeHelpers';

const formatTs = (value: unknown) => formatStoreTimestamp(value, { includeTime: false });
const makeId = makeStoreId;

function getActor() {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  return { uid: user.uid, email: user.email ?? '' };
}

async function logGrowthActivity(entry: {
  action: string;
  entityType: ActivityLogEntry['entityType'];
  entityId: string;
  summary: string;
}): Promise<void> {
  try {
    const actor = getActor();
    const id = makeId('act');
    await setDoc(doc(db, 'activity_logs', id), {
      id,
      action: clip(entry.action, 80),
      entityType: entry.entityType,
      entityId: clip(entry.entityId, 128),
      summary: clip(entry.summary, 300),
      actorUid: actor.uid,
      actorEmail: actor.email,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log write
  }
}

export const DEFAULT_LOYALTY_RULES: LoyaltyRuleConfig = {
  pointsPerHundredInr: 1,
  signupBonusPoints: 0,
  reviewBonusPoints: 50,
  referralBonusPoints: 200,
  minRedeemPoints: 100,
  pointValueInr: 1,
  enabled: true,
};

export const DEFAULT_REFERRAL_RULES: ReferralRuleConfig = {
  enabled: true,
  referrerRewardPoints: 200,
  refereeDiscountInr: 500,
  minQualifyingOrderInr: 3000,
  maxReferralsPerUser: 20,
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  orderUpdates: true,
  loyaltyUpdates: true,
  referralUpdates: true,
  marketingEmails: false,
  abandonedCartEmails: false,
};

// =========================================================================
// 1. PRODUCT REVIEWS & RATINGS
// =========================================================================
function mapReviewDoc(id: string, data: Record<string, unknown>): ProductReview {
  const createdTs = formatTs(data.createdAt);
  const updatedTs = formatTs(data.updatedAt);
  return {
    id: String(data.id ?? id),
    productId: String(data.productId ?? ''),
    productName: String(data.productName ?? ''),
    userId: String(data.userId ?? ''),
    authorName: String(data.authorName ?? 'Verified Client'),
    orderRef: String(data.orderRef ?? ''),
    rating: Number(data.rating ?? 5),
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    verifiedPurchase: Boolean(data.verifiedPurchase),
    status: (['pending', 'approved', 'hidden', 'removed'].includes(String(data.status))
      ? data.status
      : 'pending') as ReviewStatus,
    moderationNote: typeof data.moderationNote === 'string' ? data.moderationNote : undefined,
    createdAt: createdTs.label || 'Recent',
    createdAtMs: createdTs.ms,
    updatedAt: updatedTs.label,
  };
}

export function buildReviewId(uid: string, orderRef: string, productId: string): string {
  return `${uid}__${orderRef}__${productId}`;
}

export async function fetchApprovedProductReviews(productId: string): Promise<ProductReview[]> {
  try {
    const q = query(
      collection(db, 'product_reviews'),
      where('status', '==', 'approved'),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReviewDoc(d.id, d.data()))
      .filter((review) => review.productId === productId)
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

export async function fetchCustomerReviews(uid: string): Promise<ProductReview[]> {
  try {
    const q = query(
      collection(db, 'product_reviews'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReviewDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'product_reviews');
  }
}

export async function fetchAllReviewsAdmin(): Promise<ProductReview[]> {
  try {
    const snap = await getDocs(query(collection(db, 'product_reviews'), limit(200)));
    return snap.docs
      .map((d) => mapReviewDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'product_reviews');
  }
}

export async function submitProductReview(params: {
  userId: string;
  authorName: string;
  orderRef: string;
  productId: string;
  productName: string;
  rating: number;
  title: string;
  body: string;
}): Promise<ProductReview> {
  const cleanTitle = clip(params.title, 120);
  const cleanBody = clip(params.body, 1500);
  const rating = Math.round(params.rating);
  if (rating < 1 || rating > 5) throw new Error('Rating must be between 1 and 5 stars.');
  if (cleanTitle.length < 2) throw new Error('Review headline must be at least 2 characters.');
  if (cleanBody.length < 10) throw new Error('Review details must be at least 10 characters.');

  const id = buildReviewId(params.userId, params.orderRef, params.productId);
  const ref = doc(db, 'product_reviews', id);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error('You have already submitted a review for this garment from this order.');
  }

  try {
    await setDoc(ref, {
      id,
      productId: params.productId,
      productName: clip(params.productName, 120),
      userId: params.userId,
      authorName: clip(params.authorName, 100) || 'VANTA Client',
      orderRef: params.orderRef,
      rating,
      title: cleanTitle,
      body: cleanBody,
      verifiedPurchase: true,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      productId: params.productId,
      productName: clip(params.productName, 120),
      userId: params.userId,
      authorName: clip(params.authorName, 100) || 'VANTA Client',
      orderRef: params.orderRef,
      rating,
      title: cleanTitle,
      body: cleanBody,
      verifiedPurchase: true,
      status: 'pending',
      createdAt: new Date().toLocaleDateString('en-IN'),
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `product_reviews/${id}`);
  }
}

export async function updateOwnReview(params: {
  reviewId: string;
  rating: number;
  title: string;
  body: string;
}): Promise<void> {
  const cleanTitle = clip(params.title, 120);
  const cleanBody = clip(params.body, 1500);
  const rating = Math.round(params.rating);
  if (rating < 1 || rating > 5) throw new Error('Rating must be between 1 and 5 stars.');
  if (cleanTitle.length < 2) throw new Error('Headline must be at least 2 characters.');
  if (cleanBody.length < 10) throw new Error('Review must be at least 10 characters.');

  try {
    await updateDoc(doc(db, 'product_reviews', params.reviewId), {
      rating,
      title: cleanTitle,
      body: cleanBody,
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `product_reviews/${params.reviewId}`);
  }
}

export async function deleteReview(reviewId: string, isAdminAction = false): Promise<void> {
  try {
    await deleteDoc(doc(db, 'product_reviews', reviewId));
    if (isAdminAction) {
      await logGrowthActivity({
        action: 'review.delete',
        entityType: 'review',
        entityId: reviewId,
        summary: `Deleted product review ${reviewId}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `product_reviews/${reviewId}`);
  }
}

export async function moderateReviewAdmin(params: {
  review: ProductReview;
  status: ReviewStatus;
  moderationNote?: string;
}): Promise<void> {
  try {
    const patch: Record<string, unknown> = {
      status: params.status,
      updatedAt: serverTimestamp(),
    };
    if (params.moderationNote !== undefined) {
      patch.moderationNote = clip(params.moderationNote, 300);
    }
    await updateDoc(doc(db, 'product_reviews', params.review.id), patch);
    await logGrowthActivity({
      action: `review.${params.status}`,
      entityType: 'review',
      entityId: params.review.id,
      summary: `Set review on "${params.review.productName}" to ${params.status}`,
    });
    await createNotificationRecord({
      userId: params.review.userId,
      category: 'review',
      title: `Review ${params.status}`,
      message: `Your review for ${params.review.productName} is now ${params.status}.${
        params.moderationNote ? ` Note: ${clip(params.moderationNote, 120)}` : ''
      }`,
      linkHash: `#product/${params.review.productId}`,
    }).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `product_reviews/${params.review.id}`);
  }
}

// =========================================================================
// 2. LOYALTY & REWARDS
// =========================================================================
function computeTier(lifetimeEarned: number): LoyaltyAccount['tier'] {
  if (lifetimeEarned >= 2500) return 'atelier';
  if (lifetimeEarned >= 750) return 'archive';
  return 'obsidian';
}

export async function fetchLoyaltyRules(): Promise<LoyaltyRuleConfig> {
  try {
    const snap = await getDoc(doc(db, 'loyalty_rules', 'default'));
    if (!snap.exists()) return DEFAULT_LOYALTY_RULES;
    const d = snap.data();
    return {
      pointsPerHundredInr: Number(d.pointsPerHundredInr ?? 1),
      signupBonusPoints: Number(d.signupBonusPoints ?? 0),
      reviewBonusPoints: Number(d.reviewBonusPoints ?? 50),
      referralBonusPoints: Number(d.referralBonusPoints ?? 200),
      minRedeemPoints: Number(d.minRedeemPoints ?? 100),
      pointValueInr: Number(d.pointValueInr ?? 1),
      enabled: Boolean(d.enabled ?? true),
      updatedAt: formatTs(d.updatedAt).label,
    };
  } catch {
    return DEFAULT_LOYALTY_RULES;
  }
}

export async function saveLoyaltyRulesAdmin(rules: LoyaltyRuleConfig): Promise<void> {
  const payload = {
    pointsPerHundredInr: Math.max(0, Math.min(100, Number(rules.pointsPerHundredInr))),
    signupBonusPoints: Math.max(0, Math.min(5000, Math.round(rules.signupBonusPoints))),
    reviewBonusPoints: Math.max(0, Math.min(2000, Math.round(rules.reviewBonusPoints))),
    referralBonusPoints: Math.max(0, Math.min(5000, Math.round(rules.referralBonusPoints))),
    minRedeemPoints: Math.max(1, Math.min(100000, Math.round(rules.minRedeemPoints))),
    pointValueInr: Math.max(0, Math.min(100, Number(rules.pointValueInr))),
    enabled: Boolean(rules.enabled),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'loyalty_rules', 'default'), payload);
    await logGrowthActivity({
      action: 'loyalty.rules.save',
      entityType: 'loyalty',
      entityId: 'default',
      summary: `Updated loyalty rules (${payload.pointsPerHundredInr} pts/₹100, ${payload.enabled ? 'enabled' : 'paused'})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'loyalty_rules/default');
  }
}

export async function fetchLoyaltyRewards(activeOnly = true): Promise<LoyaltyReward[]> {
  try {
    const q = activeOnly
      ? query(collection(db, 'loyalty_rewards'), where('active', '==', true), limit(50))
      : query(collection(db, 'loyalty_rewards'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        pointsCost: Number(data.pointsCost ?? 0),
        discountValueInr: Number(data.discountValueInr ?? 0),
        minOrderInr: Number(data.minOrderInr ?? 0),
        active: Boolean(data.active),
        updatedAt: formatTs(data.updatedAt).label,
      };
    });
  } catch {
    return [];
  }
}

export async function saveLoyaltyRewardAdmin(reward: LoyaltyReward): Promise<void> {
  const id = clip(reward.id, 64).replace(/[^a-zA-Z0-9_-]/g, '') || makeId('rwd');
  try {
    await setDoc(doc(db, 'loyalty_rewards', id), {
      id,
      title: clip(reward.title, 100),
      description: clip(reward.description, 400),
      pointsCost: Math.max(1, Math.round(reward.pointsCost)),
      discountValueInr: Math.max(0, Math.round(reward.discountValueInr)),
      minOrderInr: Math.max(0, Math.round(reward.minOrderInr)),
      active: Boolean(reward.active),
      updatedAt: serverTimestamp(),
    });
    await logGrowthActivity({
      action: 'loyalty.reward.save',
      entityType: 'loyalty',
      entityId: id,
      summary: `Saved reward "${clip(reward.title, 60)}" (${reward.pointsCost} pts)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `loyalty_rewards/${id}`);
  }
}

export async function deleteLoyaltyRewardAdmin(rewardId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'loyalty_rewards', rewardId));
    await logGrowthActivity({
      action: 'loyalty.reward.delete',
      entityType: 'loyalty',
      entityId: rewardId,
      summary: `Deleted reward ${rewardId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `loyalty_rewards/${rewardId}`);
  }
}

export async function fetchLoyaltyAccount(uid: string): Promise<LoyaltyAccount | null> {
  try {
    const snap = await getDoc(doc(db, 'loyalty_accounts', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid ?? uid),
      pointsBalance: Number(d.pointsBalance ?? 0),
      lifetimeEarned: Number(d.lifetimeEarned ?? 0),
      lifetimeRedeemed: Number(d.lifetimeRedeemed ?? 0),
      tier: (['obsidian', 'archive', 'atelier'].includes(String(d.tier)) ? d.tier : 'obsidian') as LoyaltyAccount['tier'],
      updatedAt: formatTs(d.updatedAt).label,
    };
  } catch {
    return null;
  }
}

export async function fetchAllLoyaltyAccountsAdmin(): Promise<LoyaltyAccount[]> {
  try {
    const snap = await getDocs(query(collection(db, 'loyalty_accounts'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        pointsBalance: Number(data.pointsBalance ?? 0),
        lifetimeEarned: Number(data.lifetimeEarned ?? 0),
        lifetimeRedeemed: Number(data.lifetimeRedeemed ?? 0),
        tier: (['obsidian', 'archive', 'atelier'].includes(String(data.tier)) ? data.tier : 'obsidian') as LoyaltyAccount['tier'],
        updatedAt: formatTs(data.updatedAt).label,
      };
    });
  } catch {
    return [];
  }
}

function mapLoyaltyTx(id: string, data: Record<string, unknown>): LoyaltyTransaction {
  const ts = formatTs(data.createdAt);
  return {
    id: String(data.id ?? id),
    uid: String(data.uid ?? ''),
    type: String(data.type ?? 'adjustment') as LoyaltyTransactionType,
    points: Number(data.points ?? 0),
    balanceAfter: Number(data.balanceAfter ?? 0),
    description: String(data.description ?? ''),
    sourceOrderRef: typeof data.sourceOrderRef === 'string' ? data.sourceOrderRef : undefined,
    sourceRewardId: typeof data.sourceRewardId === 'string' ? data.sourceRewardId : undefined,
    status: (['posted', 'pending', 'reversed', 'rejected'].includes(String(data.status))
      ? data.status
      : 'posted') as LoyaltyTransaction['status'],
    actorUid: typeof data.actorUid === 'string' ? data.actorUid : undefined,
    createdAt: ts.label || 'Recent',
    createdAtMs: ts.ms,
  };
}

export async function fetchLoyaltyTransactions(uid?: string): Promise<LoyaltyTransaction[]> {
  try {
    const q = uid
      ? query(collection(db, 'loyalty_transactions'), where('uid', '==', uid), limit(100))
      : query(collection(db, 'loyalty_transactions'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapLoyaltyTx(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

/**
 * Atomic admin points adjustment/credit/reversal with negative balance & duplicate-order guards.
 */
export async function applyLoyaltyTransactionAdmin(params: {
  uid: string;
  type: LoyaltyTransactionType;
  points: number;
  description: string;
  sourceOrderRef?: string;
  deterministicId?: string;
}): Promise<number> {
  const actor = getActor();
  const delta = Math.round(params.points);
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error('Points delta must be a non-zero integer.');
  }

  const txId = params.deterministicId
    ? params.deterministicId.replace(/[^a-zA-Z0-9_-]/g, '_')
    : makeId('ltx');
  const accountRef = doc(db, 'loyalty_accounts', params.uid);
  const txRef = doc(db, 'loyalty_transactions', txId);

  try {
    const balanceAfter = await runTransaction(db, async (tx) => {
      const existingTx = await tx.get(txRef);
      if (existingTx.exists()) {
        throw new Error('This loyalty transaction has already been recorded (duplicate prevented).');
      }
      const accSnap = await tx.get(accountRef);
      const curBalance = accSnap.exists() ? Number(accSnap.data().pointsBalance ?? 0) : 0;
      const curEarned = accSnap.exists() ? Number(accSnap.data().lifetimeEarned ?? 0) : 0;
      const curRedeemed = accSnap.exists() ? Number(accSnap.data().lifetimeRedeemed ?? 0) : 0;

      const nextBalance = curBalance + delta;
      if (nextBalance < 0) {
        throw new Error(`Insufficient balance. Resulting balance (${nextBalance}) cannot be negative.`);
      }

      const nextEarned = delta > 0 ? curEarned + delta : curEarned;
      const nextRedeemed = delta < 0 ? curRedeemed + Math.abs(delta) : curRedeemed;

      tx.set(accountRef, {
        uid: params.uid,
        pointsBalance: nextBalance,
        lifetimeEarned: nextEarned,
        lifetimeRedeemed: nextRedeemed,
        tier: computeTier(nextEarned),
        updatedAt: serverTimestamp(),
      });

      const txDoc: Record<string, unknown> = {
        id: txId,
        uid: params.uid,
        type: params.type,
        points: delta,
        balanceAfter: nextBalance,
        description: clip(params.description, 240),
        status: 'posted',
        actorUid: actor.uid,
        createdAt: serverTimestamp(),
      };
      if (params.sourceOrderRef) txDoc.sourceOrderRef = clip(params.sourceOrderRef, 64);
      tx.set(txRef, txDoc);
      return nextBalance;
    });

    await logGrowthActivity({
      action: `loyalty.${params.type}`,
      entityType: 'loyalty',
      entityId: params.uid,
      summary: `${delta > 0 ? '+' : ''}${delta} pts (${params.type}) for ${params.uid}`,
    });

    await createNotificationRecord({
      userId: params.uid,
      category: 'loyalty',
      title: delta > 0 ? 'VANTA Points Earned' : 'VANTA Points Updated',
      message: `${delta > 0 ? '+' : ''}${delta} points: ${clip(params.description, 160)}. New balance: ${balanceAfter} pts.`,
      linkHash: '#account/rewards',
    }).catch(() => undefined);

    return balanceAfter;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `loyalty_transactions/${txId}`);
  }
}

export async function requestRewardRedemption(params: {
  uid: string;
  reward: LoyaltyReward;
  currentBalance: number;
}): Promise<void> {
  if (params.currentBalance < params.reward.pointsCost) {
    throw new Error('Insufficient points balance for this reward.');
  }
  const txId = makeId('rdm');
  try {
    await setDoc(doc(db, 'loyalty_transactions', txId), {
      id: txId,
      uid: params.uid,
      type: 'redeem-request',
      points: -Math.abs(Math.round(params.reward.pointsCost)),
      balanceAfter: params.currentBalance,
      description: `Redemption request: ${clip(params.reward.title, 100)}`,
      sourceRewardId: params.reward.id,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `loyalty_transactions/${txId}`);
  }
}

export async function resolveRedemptionRequestAdmin(params: {
  tx: LoyaltyTransaction;
  approve: boolean;
}): Promise<void> {
  const actor = getActor();
  const txRef = doc(db, 'loyalty_transactions', params.tx.id);
  const accRef = doc(db, 'loyalty_accounts', params.tx.uid);
  const cost = Math.abs(params.tx.points);

  try {
    const newBalance = await runTransaction(db, async (trx) => {
      const snap = await trx.get(txRef);
      if (!snap.exists() || snap.data().status !== 'pending') {
        throw new Error('Redemption request is no longer pending.');
      }
      const accSnap = await trx.get(accRef);
      const curBalance = accSnap.exists() ? Number(accSnap.data().pointsBalance ?? 0) : 0;
      const curEarned = accSnap.exists() ? Number(accSnap.data().lifetimeEarned ?? 0) : 0;
      const curRedeemed = accSnap.exists() ? Number(accSnap.data().lifetimeRedeemed ?? 0) : 0;

      if (!params.approve) {
        trx.update(txRef, {
          status: 'rejected',
          balanceAfter: curBalance,
          actorUid: actor.uid,
        });
        return curBalance;
      }

      if (curBalance < cost) {
        throw new Error(`Customer only has ${curBalance} pts (needs ${cost} pts).`);
      }

      const nextBalance = curBalance - cost;
      trx.set(accRef, {
        uid: params.tx.uid,
        pointsBalance: nextBalance,
        lifetimeEarned: curEarned,
        lifetimeRedeemed: curRedeemed + cost,
        tier: computeTier(curEarned),
        updatedAt: serverTimestamp(),
      });
      trx.update(txRef, {
        status: 'posted',
        balanceAfter: nextBalance,
        actorUid: actor.uid,
      });
      return nextBalance;
    });

    await createNotificationRecord({
      userId: params.tx.uid,
      category: 'loyalty',
      title: params.approve ? 'Reward Redemption Approved' : 'Reward Redemption Declined',
      message: params.approve
        ? `${params.tx.description} approved (−${cost} pts). Balance: ${newBalance} pts.`
        : `${params.tx.description} was declined. No points were deducted.`,
      linkHash: '#account/rewards',
    }).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `loyalty_transactions/${params.tx.id}`);
  }
}

// =========================================================================
// 3. GIFT CARDS (Admin-issued; public purchase gated on live payment gateway)
// =========================================================================
export function sanitizeGiftCardCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
}

function mapGiftCard(code: string, data: Record<string, unknown>): GiftCardRecord {
  const createdTs = formatTs(data.createdAt);
  const updatedTs = formatTs(data.updatedAt);
  return {
    code: String(data.code ?? code),
    initialBalanceInr: Number(data.initialBalanceInr ?? 0),
    currentBalanceInr: Number(data.currentBalanceInr ?? 0),
    status: (['active', 'depleted', 'voided', 'expired'].includes(String(data.status))
      ? data.status
      : 'active') as GiftCardStatus,
    recipientEmail: typeof data.recipientEmail === 'string' ? data.recipientEmail : undefined,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    note: typeof data.note === 'string' ? data.note : undefined,
    issuedByUid: String(data.issuedByUid ?? ''),
    expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
    createdAt: createdTs.label || 'Recent',
    createdAtMs: createdTs.ms,
    updatedAt: updatedTs.label,
  };
}

export async function lookupGiftCardByCode(rawCode: string): Promise<GiftCardRecord | null> {
  const code = sanitizeGiftCardCode(rawCode);
  if (code.length < 4) return null;
  try {
    const snap = await getDoc(doc(db, 'gift_cards', code));
    if (!snap.exists()) return null;
    return mapGiftCard(snap.id, snap.data());
  } catch {
    return null;
  }
}

export async function fetchCustomerGiftCards(uid: string): Promise<GiftCardRecord[]> {
  try {
    const q = query(collection(db, 'gift_cards'), where('ownerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapGiftCard(d.id, d.data()));
  } catch {
    return [];
  }
}

export async function fetchAllGiftCardsAdmin(): Promise<GiftCardRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'gift_cards'), limit(200)));
    return snap.docs
      .map((d) => mapGiftCard(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

export async function fetchGiftCardTransactionsAdmin(): Promise<GiftCardTransaction[]> {
  try {
    const snap = await getDocs(query(collection(db, 'gift_card_transactions'), limit(200)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = formatTs(data.createdAt);
        return {
          id: String(data.id ?? d.id),
          code: String(data.code ?? ''),
          type: String(data.type ?? 'adjust') as GiftCardTransaction['type'],
          amountInr: Number(data.amountInr ?? 0),
          balanceAfterInr: Number(data.balanceAfterInr ?? 0),
          note: String(data.note ?? ''),
          actorUid: String(data.actorUid ?? ''),
          createdAt: ts.label || 'Recent',
          createdAtMs: ts.ms,
        };
      })
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

export async function issueGiftCardAdmin(params: {
  code?: string;
  initialBalanceInr: number;
  recipientEmail?: string;
  ownerUid?: string;
  expiresAt?: string;
  note?: string;
}): Promise<GiftCardRecord> {
  const actor = getActor();
  const amount = Math.round(params.initialBalanceInr);
  if (amount < 1) throw new Error('Initial balance must be at least ₹1.');
  const code =
    sanitizeGiftCardCode(params.code ?? '') ||
    `VGC-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

  const cardRef = doc(db, 'gift_cards', code);
  const txId = makeId('gct');

  try {
    await runTransaction(db, async (tx) => {
      const existing = await tx.get(cardRef);
      if (existing.exists()) {
        throw new Error(`Gift card code ${code} already exists.`);
      }
      const docPayload: Record<string, unknown> = {
        code,
        initialBalanceInr: amount,
        currentBalanceInr: amount,
        status: 'active',
        issuedByUid: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.recipientEmail?.trim()) docPayload.recipientEmail = clip(params.recipientEmail, 160);
      if (params.ownerUid?.trim()) docPayload.ownerUid = clip(params.ownerUid, 128);
      if (params.expiresAt?.trim()) docPayload.expiresAt = clip(params.expiresAt, 40);
      if (params.note?.trim()) docPayload.note = clip(params.note, 240);

      tx.set(cardRef, docPayload);
      tx.set(doc(db, 'gift_card_transactions', txId), {
        id: txId,
        code,
        type: 'issue',
        amountInr: amount,
        balanceAfterInr: amount,
        note: clip(params.note || 'Admin-issued gift card (unpaid / store credit)', 240),
        actorUid: actor.uid,
        createdAt: serverTimestamp(),
      });
    });

    await logGrowthActivity({
      action: 'giftcard.issue',
      entityType: 'gift-card',
      entityId: code,
      summary: `Issued gift card ${code} (₹${amount.toLocaleString('en-IN')})`,
    });

    return {
      code,
      initialBalanceInr: amount,
      currentBalanceInr: amount,
      status: 'active',
      recipientEmail: params.recipientEmail,
      ownerUid: params.ownerUid,
      issuedByUid: actor.uid,
      createdAt: new Date().toLocaleDateString('en-IN'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gift_cards/${code}`);
  }
}

export async function adjustGiftCardAdmin(params: {
  code: string;
  deltaInr: number;
  voidCard?: boolean;
  note: string;
}): Promise<number> {
  const actor = getActor();
  const code = sanitizeGiftCardCode(params.code);
  const cardRef = doc(db, 'gift_cards', code);
  const txId = makeId('gct');

  try {
    const nextBalance = await runTransaction(db, async (tx) => {
      const snap = await tx.get(cardRef);
      if (!snap.exists()) throw new Error('Gift card not found.');
      const cur = Number(snap.data().currentBalanceInr ?? 0);
      if (params.voidCard) {
        tx.update(cardRef, {
          currentBalanceInr: 0,
          status: 'voided',
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'gift_card_transactions', txId), {
          id: txId,
          code,
          type: 'void',
          amountInr: -cur,
          balanceAfterInr: 0,
          note: clip(params.note || 'Voided by admin', 240),
          actorUid: actor.uid,
          createdAt: serverTimestamp(),
        });
        return 0;
      }
      const next = cur + Math.round(params.deltaInr);
      if (next < 0) {
        throw new Error(`Adjustment blocked: gift card balance (${next}) cannot be negative.`);
      }
      const nextStatus: GiftCardStatus = next === 0 ? 'depleted' : 'active';
      tx.update(cardRef, {
        currentBalanceInr: next,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, 'gift_card_transactions', txId), {
        id: txId,
        code,
        type: 'adjust',
        amountInr: Math.round(params.deltaInr),
        balanceAfterInr: next,
        note: clip(params.note || 'Manual admin adjustment', 240),
        actorUid: actor.uid,
        createdAt: serverTimestamp(),
      });
      return next;
    });
    return nextBalance;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gift_cards/${code}`);
  }
}

// =========================================================================
// 4. REFERRAL PROGRAMME
// =========================================================================
export async function fetchReferralRules(): Promise<ReferralRuleConfig> {
  try {
    const snap = await getDoc(doc(db, 'referral_rules', 'default'));
    if (!snap.exists()) return DEFAULT_REFERRAL_RULES;
    const d = snap.data();
    return {
      enabled: Boolean(d.enabled ?? true),
      referrerRewardPoints: Number(d.referrerRewardPoints ?? 200),
      refereeDiscountInr: Number(d.refereeDiscountInr ?? 500),
      minQualifyingOrderInr: Number(d.minQualifyingOrderInr ?? 3000),
      maxReferralsPerUser: Number(d.maxReferralsPerUser ?? 20),
      updatedAt: formatTs(d.updatedAt).label,
    };
  } catch {
    return DEFAULT_REFERRAL_RULES;
  }
}

export async function saveReferralRulesAdmin(rules: ReferralRuleConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'referral_rules', 'default'), {
      enabled: Boolean(rules.enabled),
      referrerRewardPoints: Math.max(0, Math.round(rules.referrerRewardPoints)),
      refereeDiscountInr: Math.max(0, Math.round(rules.refereeDiscountInr)),
      minQualifyingOrderInr: Math.max(0, Math.round(rules.minQualifyingOrderInr)),
      maxReferralsPerUser: Math.max(1, Math.round(rules.maxReferralsPerUser)),
      updatedAt: serverTimestamp(),
    });
    await logGrowthActivity({
      action: 'referral.rules.save',
      entityType: 'referral',
      entityId: 'default',
      summary: `Updated referral rules (${rules.referrerRewardPoints} pts, min ₹${rules.minQualifyingOrderInr})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'referral_rules/default');
  }
}

export async function getOrCreateCustomerReferralCode(params: {
  uid: string;
  fullName: string;
}): Promise<ReferralCodeRecord> {
  const existingQ = query(
    collection(db, 'referral_codes'),
    where('ownerUid', '==', params.uid),
    limit(1)
  );
  const existingSnap = await getDocs(existingQ);
  if (!existingSnap.empty) {
    const d = existingSnap.docs[0].data();
    return {
      code: String(d.code ?? existingSnap.docs[0].id),
      ownerUid: String(d.ownerUid),
      ownerName: String(d.ownerName ?? params.fullName),
      usesCount: Number(d.usesCount ?? 0),
      active: Boolean(d.active),
      createdAt: formatTs(d.createdAt).label,
    };
  }

  const prefix = params.fullName.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'VNT';
  const code = `VANTA-${prefix}-${params.uid.slice(0, 4).toUpperCase()}`;
  try {
    await setDoc(doc(db, 'referral_codes', code), {
      code,
      ownerUid: params.uid,
      ownerName: clip(params.fullName, 100) || 'VANTA Client',
      usesCount: 0,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', params.uid), {
      referralCode: code,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);

    return {
      code,
      ownerUid: params.uid,
      ownerName: clip(params.fullName, 100) || 'VANTA Client',
      usesCount: 0,
      active: true,
      createdAt: new Date().toLocaleDateString('en-IN'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `referral_codes/${code}`);
  }
}

export async function claimReferralCode(params: {
  rawCode: string;
  refereeUid: string;
  refereeEmail: string;
}): Promise<void> {
  const code = params.rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!code) throw new Error('Enter a valid referral code.');
  const codeSnap = await getDoc(doc(db, 'referral_codes', code));
  if (!codeSnap.exists()) throw new Error('Referral code not found.');
  const codeData = codeSnap.data();
  if (!codeData.active) throw new Error('This referral code is currently disabled.');
  if (codeData.ownerUid === params.refereeUid) {
    throw new Error('Self-referrals are not permitted.');
  }

  const refDoc = doc(db, 'referrals', params.refereeUid);
  const already = await getDoc(refDoc);
  if (already.exists()) {
    throw new Error('A referral has already been claimed on this account.');
  }

  try {
    await setDoc(refDoc, {
      id: params.refereeUid,
      code,
      referrerUid: String(codeData.ownerUid),
      refereeUid: params.refereeUid,
      refereeEmail: clip(params.refereeEmail, 160),
      status: 'pending',
      rewardPointsIssued: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `referrals/${params.refereeUid}`);
  }
}

function mapReferral(id: string, data: Record<string, unknown>): ReferralRecord {
  const ts = formatTs(data.createdAt);
  return {
    id: String(data.id ?? id),
    code: String(data.code ?? ''),
    referrerUid: String(data.referrerUid ?? ''),
    refereeUid: String(data.refereeUid ?? ''),
    refereeEmail: typeof data.refereeEmail === 'string' ? data.refereeEmail : undefined,
    qualifyingOrderRef: typeof data.qualifyingOrderRef === 'string' ? data.qualifyingOrderRef : undefined,
    status: (['pending', 'qualified', 'rewarded', 'rejected', 'disabled'].includes(String(data.status))
      ? data.status
      : 'pending') as ReferralStatus,
    rewardPointsIssued: Number(data.rewardPointsIssued ?? 0),
    note: typeof data.note === 'string' ? data.note : undefined,
    createdAt: ts.label || 'Recent',
    createdAtMs: ts.ms,
    updatedAt: formatTs(data.updatedAt).label,
  };
}

export async function fetchCustomerReferrals(uid: string): Promise<ReferralRecord[]> {
  try {
    const q = query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReferral(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

export async function fetchAllReferralsAdmin(): Promise<ReferralRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'referrals'), limit(200)));
    return snap.docs
      .map((d) => mapReferral(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

export async function fetchAllReferralCodesAdmin(): Promise<ReferralCodeRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'referral_codes'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        code: String(data.code ?? d.id),
        ownerUid: String(data.ownerUid ?? ''),
        ownerName: String(data.ownerName ?? ''),
        usesCount: Number(data.usesCount ?? 0),
        active: Boolean(data.active),
        createdAt: formatTs(data.createdAt).label,
      };
    });
  } catch {
    return [];
  }
}

export async function toggleReferralCodeAdmin(code: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'referral_codes', code), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `referral_codes/${code}`);
  }
}

export async function updateReferralStatusAdmin(params: {
  referral: ReferralRecord;
  status: ReferralStatus;
  issuePoints?: number;
  note?: string;
}): Promise<void> {
  try {
    if (params.status === 'rewarded' && params.issuePoints && params.issuePoints > 0) {
      await applyLoyaltyTransactionAdmin({
        uid: params.referral.referrerUid,
        type: 'earn-referral',
        points: params.issuePoints,
        description: `Referral reward for ${params.referral.code}`,
        deterministicId: `ref_reward_${params.referral.id}`,
      });
    }
    const patch: Record<string, unknown> = {
      status: params.status,
      updatedAt: serverTimestamp(),
    };
    if (params.issuePoints && params.status === 'rewarded') {
      patch.rewardPointsIssued = Math.round(params.issuePoints);
    }
    if (params.note !== undefined) patch.note = clip(params.note, 240);
    await updateDoc(doc(db, 'referrals', params.referral.id), patch);
    await logGrowthActivity({
      action: `referral.${params.status}`,
      entityType: 'referral',
      entityId: params.referral.id,
      summary: `Referral ${params.referral.code} marked ${params.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `referrals/${params.referral.id}`);
  }
}

// =========================================================================
// 5. ABANDONED CARTS
// =========================================================================
export async function syncAuthenticatedCart(params: {
  userId: string;
  customerEmail?: string;
  customerName?: string;
  items: BagItem[];
  subtotalInr: number;
  marketingConsent: boolean;
  converted?: boolean;
  convertedOrderRef?: string;
}): Promise<void> {
  const cartId = `user_${params.userId}`;
  const itemsCount = params.items.reduce((s, it) => s + it.quantity, 0);
  try {
    const payload: Record<string, unknown> = {
      id: cartId,
      userId: params.userId,
      items: params.items.slice(0, 30),
      subtotalInr: Math.max(0, Math.round(params.subtotalInr)),
      itemsCount,
      marketingConsent: Boolean(params.marketingConsent),
      converted: Boolean(params.converted),
      recoveryEmailStatus: params.marketingConsent ? 'not-configured' : 'skipped-no-consent',
      lastActiveMs: Date.now(),
      updatedAt: serverTimestamp(),
    };
    if (params.customerEmail) payload.customerEmail = clip(params.customerEmail, 160);
    if (params.customerName) payload.customerName = clip(params.customerName, 100);
    if (params.convertedOrderRef) payload.convertedOrderRef = clip(params.convertedOrderRef, 64);

    await setDoc(doc(db, 'abandoned_carts', cartId), payload);
  } catch {
    // Silent background cart sync failure shouldn't disrupt checkout UX
  }
}

export async function fetchAllAbandonedCartsAdmin(): Promise<AbandonedCartRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'abandoned_carts'), limit(200)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ms = Number(data.lastActiveMs ?? 0);
        return {
          id: String(data.id ?? d.id),
          userId: typeof data.userId === 'string' ? data.userId : undefined,
          customerEmail: typeof data.customerEmail === 'string' ? data.customerEmail : undefined,
          customerName: typeof data.customerName === 'string' ? data.customerName : undefined,
          items: Array.isArray(data.items) ? (data.items as BagItem[]) : [],
          subtotalInr: Number(data.subtotalInr ?? 0),
          itemsCount: Number(data.itemsCount ?? 0),
          marketingConsent: Boolean(data.marketingConsent),
          converted: Boolean(data.converted),
          convertedOrderRef: typeof data.convertedOrderRef === 'string' ? data.convertedOrderRef : undefined,
          recoveryEmailStatus: String(data.recoveryEmailStatus ?? 'not-sent') as AbandonedCartRecord['recoveryEmailStatus'],
          lastActiveAt: ms ? new Date(ms).toLocaleString('en-IN') : formatTs(data.updatedAt).label,
          lastActiveMs: ms,
          updatedAt: formatTs(data.updatedAt).label,
        };
      })
      .sort((a, b) => (b.lastActiveMs ?? 0) - (a.lastActiveMs ?? 0));
  } catch {
    return [];
  }
}

export async function fetchCartRecoveryCampaignsAdmin(): Promise<CartRecoveryCampaign[]> {
  try {
    const snap = await getDocs(query(collection(db, 'cart_recovery_campaigns'), limit(20)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? ''),
        inactiveAfterHours: Number(data.inactiveAfterHours ?? 24),
        reminderLimit: Number(data.reminderLimit ?? 1),
        promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
        active: Boolean(data.active),
        updatedAt: formatTs(data.updatedAt).label,
      };
    });
  } catch {
    return [];
  }
}

export async function saveCartRecoveryCampaignAdmin(c: CartRecoveryCampaign): Promise<void> {
  const id = clip(c.id, 64).replace(/[^a-zA-Z0-9_-]/g, '') || makeId('crc');
  try {
    await setDoc(doc(db, 'cart_recovery_campaigns', id), {
      id,
      name: clip(c.name, 100),
      inactiveAfterHours: Math.max(1, Math.min(720, Math.round(c.inactiveAfterHours))),
      reminderLimit: Math.max(1, Math.min(5, Math.round(c.reminderLimit))),
      ...(c.promoCode ? { promoCode: clip(c.promoCode.toUpperCase(), 32) } : {}),
      active: Boolean(c.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cart_recovery_campaigns/${id}`);
  }
}

// =========================================================================
// 6. NOTIFICATIONS
// =========================================================================
function mapNotificationDoc(id: string, data: Record<string, unknown>): NotificationRecord {
  const ts = formatTs(data.createdAt);
  return {
    id: String(data.id ?? id),
    userId: String(data.userId ?? ''),
    category: (['order', 'shipping', 'loyalty', 'referral', 'review', 'promotion', 'support'].includes(
      String(data.category)
    )
      ? data.category
      : 'order') as NotificationCategory,
    title: String(data.title ?? ''),
    message: String(data.message ?? ''),
    linkHash: typeof data.linkHash === 'string' ? data.linkHash : undefined,
    channel: data.channel === 'email' ? 'email' : 'in-app',
    emailDeliveryStatus: (['not-applicable', 'not-configured', 'sent', 'failed'].includes(
      String(data.emailDeliveryStatus)
    )
      ? data.emailDeliveryStatus
      : 'not-applicable') as NotificationRecord['emailDeliveryStatus'],
    read: Boolean(data.read),
    createdAt: ts.label || 'Recent',
    createdAtMs: ts.ms,
  };
}

export async function createNotificationRecord(params: {
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  linkHash?: string;
  channel?: 'in-app' | 'email';
  emailDeliveryStatus?: NotificationRecord['emailDeliveryStatus'];
}): Promise<void> {
  const id = makeId('ntf');
  const payload: Record<string, unknown> = {
    id,
    userId: params.userId,
    category: params.category,
    title: clip(params.title, 120),
    message: clip(params.message, 500),
    channel: params.channel ?? 'in-app',
    emailDeliveryStatus: params.emailDeliveryStatus ?? 'not-applicable',
    read: false,
    createdAt: serverTimestamp(),
  };
  if (params.linkHash) payload.linkHash = clip(params.linkHash, 120);
  await setDoc(doc(db, 'users', params.userId, 'notifications', id), payload);
}

export async function fetchCustomerNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const q = query(collection(db, 'users', uid, 'notifications'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapNotificationDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications/${notifId}`);
  }
}

export async function saveNotificationPreferences(
  uid: string,
  prefs: NotificationPreferences
): Promise<NotificationPreferences> {
  const clean: NotificationPreferences = {
    orderUpdates: Boolean(prefs.orderUpdates),
    loyaltyUpdates: Boolean(prefs.loyaltyUpdates),
    referralUpdates: Boolean(prefs.referralUpdates),
    marketingEmails: Boolean(prefs.marketingEmails),
    abandonedCartEmails: Boolean(prefs.abandonedCartEmails),
    updatedAt: new Date().toISOString(),
  };
  try {
    await updateDoc(doc(db, 'users', uid), {
      notificationPreferences: clean,
      marketingConsent: clean.marketingEmails,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}
