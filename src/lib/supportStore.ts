import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../types';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { EMAIL_REGEX, clip, formatStoreTimestamp, makeStoreId } from './storeHelpers';

export const SUPPORT_CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  'order-issue': 'Order & Delivery Issue',
  'payment-billing': 'Payment / Billing Concern',
  'sizing-exchange': 'Size, Fit & Exchange',
  'damaged-item': 'Damaged or Incorrect Item',
  'website-bug': 'Website / Technical Issue',
  general: 'General & Styling Inquiry',
};

const VALID_CATEGORIES = new Set<SupportTicketCategory>([
  'order-issue',
  'payment-billing',
  'sizing-exchange',
  'damaged-item',
  'website-bug',
  'general',
]);

const VALID_STATUSES = new Set<SupportTicketStatus>(['open', 'in-progress', 'resolved', 'closed']);
const VALID_PRIORITIES = new Set<SupportTicketPriority>(['low', 'normal', 'high', 'urgent']);

const formatTs = (val: unknown) => formatStoreTimestamp(val, { includeTime: true });

function makeTicketRef(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `TKT-${num}`;
}

function mapTicketDoc(id: string, data: Record<string, unknown>): SupportTicket {
  const createdTs = formatTs(data.createdAt);
  const updatedTs = formatTs(data.updatedAt);
  const rawCat = String(data.category ?? 'general') as SupportTicketCategory;
  const rawStatus = String(data.status ?? 'open') as SupportTicketStatus;
  const rawPriority = String(data.priority ?? 'normal') as SupportTicketPriority;

  return {
    id: String(data.id ?? id),
    ticketRef: String(data.ticketRef ?? id),
    userId: String(data.userId ?? 'guest'),
    customerName: String(data.customerName ?? 'Client'),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: typeof data.customerPhone === 'string' ? data.customerPhone : undefined,
    orderRef: typeof data.orderRef === 'string' ? data.orderRef : undefined,
    pageUrl: typeof data.pageUrl === 'string' ? data.pageUrl : undefined,
    category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'general',
    priority: VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'normal',
    subject: String(data.subject ?? ''),
    message: String(data.message ?? ''),
    status: VALID_STATUSES.has(rawStatus) ? rawStatus : 'open',
    adminReply: typeof data.adminReply === 'string' ? data.adminReply : undefined,
    resolvedByEmail:
      typeof data.resolvedByEmail === 'string' ? data.resolvedByEmail : undefined,
    createdAt: createdTs.label,
    createdAtMs: createdTs.ms,
    updatedAt: updatedTs.label,
  };
}

export async function submitSupportTicket(input: {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  orderRef?: string;
  pageUrl?: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
}): Promise<{
  ticket: SupportTicket;
  adminAlertDelivered: boolean;
  customerReceiptDelivered: boolean;
  emailError?: string;
}> {
  const customerName = clip(input.customerName, 100);
  const customerEmail = clip(input.customerEmail, 160).toLowerCase();
  const customerPhone = clip(input.customerPhone, 24);
  const rawOrderRef = clip(input.orderRef, 64).replace(/[^a-zA-Z0-9_-]/g, '');
  const pageUrl = clip(input.pageUrl, 200);
  const subject = clip(input.subject, 140);
  const message = clip(input.message, 2000);
  const category: SupportTicketCategory = VALID_CATEGORIES.has(input.category)
    ? input.category
    : 'general';

  if (customerName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (!EMAIL_REGEX.test(customerEmail)) {
    throw new Error('Please enter a valid email address so we can reply to you.');
  }
  if (subject.length < 3) {
    throw new Error('Please enter a brief subject for your concern.');
  }
  if (message.length < 10) {
    throw new Error('Please describe your issue in at least 10 characters so we can help.');
  }

  const currentUser = auth.currentUser;
  const userId =
    currentUser && currentUser.emailVerified ? currentUser.uid : 'guest';
  const id = makeStoreId('tkt');
  const ticketRef = makeTicketRef();

  const payload: Record<string, unknown> = {
    id,
    ticketRef,
    userId,
    customerName,
    customerEmail,
    category,
    priority: 'normal',
    subject,
    message,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (customerPhone) payload.customerPhone = customerPhone;
  if (rawOrderRef) payload.orderRef = rawOrderRef;
  if (pageUrl) payload.pageUrl = pageUrl;

  try {
    await setDoc(doc(db, 'support_tickets', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `support_tickets/${id}`);
  }

  let adminAlertDelivered = false;
  let customerReceiptDelivered = false;
  let emailError: string | undefined;

  try {
    const resp = await fetch('/api/support/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketRef,
        customerName,
        customerEmail,
        customerPhone: customerPhone || undefined,
        categoryLabel: SUPPORT_CATEGORY_LABELS[category],
        orderRef: rawOrderRef || undefined,
        pageUrl: pageUrl || undefined,
        subject,
        message,
      }),
    });
    const resData = (await resp.json().catch(() => ({}))) as {
      adminAlertDelivered?: boolean;
      customerReceiptDelivered?: boolean;
      error?: string;
    };
    adminAlertDelivered = Boolean(resData.adminAlertDelivered);
    customerReceiptDelivered = Boolean(resData.customerReceiptDelivered);
    if (resData.error) emailError = resData.error;
  } catch {
    // Non-blocking email alert
  }

  return {
    ticket: {
      id,
      ticketRef,
      userId,
      customerName,
      customerEmail,
      customerPhone: customerPhone || undefined,
      orderRef: rawOrderRef || undefined,
      pageUrl: pageUrl || undefined,
      category,
      priority: 'normal',
      subject,
      message,
      status: 'open',
      createdAt: 'Just now',
      createdAtMs: Date.now(),
      updatedAt: 'Just now',
    },
    adminAlertDelivered,
    customerReceiptDelivered,
    emailError,
  };
}

export async function fetchMySupportTickets(uid: string): Promise<SupportTicket[]> {
  if (!uid || uid === 'guest') return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'support_tickets'), where('userId', '==', uid), limit(50))
    );
    return snap.docs
      .map((d) => mapTicketDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'support_tickets');
  }
}

export async function closeMySupportTicket(ticketId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'support_tickets', ticketId), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `support_tickets/${ticketId}`);
  }
}

export async function fetchAllSupportTicketsAdmin(maxCount = 200): Promise<SupportTicket[]> {
  try {
    const snap = await getDocs(query(collection(db, 'support_tickets'), limit(maxCount)));
    return snap.docs
      .map((d) => mapTicketDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'support_tickets');
  }
}

export async function updateSupportTicketAdmin(params: {
  ticket: SupportTicket;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  adminReply?: string;
}): Promise<void> {
  const actor = auth.currentUser;
  if (!actor) throw new Error('Administrator sign-in required.');

  const trimmedReply = clip(params.adminReply, 2000);
  const updatePayload: Record<string, unknown> = {
    status: params.status,
    priority: params.priority,
    resolvedByEmail: clip(actor.email ?? 'admin@vanta.studio', 160),
    updatedAt: serverTimestamp(),
  };
  if (trimmedReply) {
    updatePayload.adminReply = trimmedReply;
  }

  try {
    await updateDoc(doc(db, 'support_tickets', params.ticket.id), updatePayload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `support_tickets/${params.ticket.id}`
    );
  }

  // Non-blocking audit log
  try {
    const actId = makeStoreId('act');
    await setDoc(doc(db, 'activity_logs', actId), {
      id: actId,
      action: 'support.update',
      entityType: 'support',
      entityId: params.ticket.id,
      summary: `Updated ticket ${params.ticket.ticketRef} → ${params.status} (${params.priority})`,
      actorUid: actor.uid,
      actorEmail: actor.email ?? '',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }

  // In-app notification when ticket belongs to a signed-in user
  if (params.ticket.userId && params.ticket.userId !== 'guest' && trimmedReply) {
    try {
      const notifId = makeStoreId('ntf');
      await setDoc(doc(db, 'users', params.ticket.userId, 'notifications', notifId), {
        id: notifId,
        userId: params.ticket.userId,
        category: 'support',
        title: `Concierge Reply · ${params.ticket.ticketRef}`,
        message: clip(trimmedReply, 480),
        linkHash: '#contact',
        channel: 'in-app',
        emailDeliveryStatus: 'not-applicable',
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking notification write
    }
  }
}

export async function deleteSupportTicketAdmin(ticketId: string, ticketRef: string): Promise<void> {
  const actor = auth.currentUser;
  if (!actor) throw new Error('Administrator sign-in required.');

  try {
    await deleteDoc(doc(db, 'support_tickets', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `support_tickets/${ticketId}`);
  }

  try {
    const actId = makeStoreId('act');
    await setDoc(doc(db, 'activity_logs', actId), {
      id: actId,
      action: 'support.delete',
      entityType: 'support',
      entityId: ticketId,
      summary: `Deleted support ticket ${ticketRef}`,
      actorUid: actor.uid,
      actorEmail: actor.email ?? '',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }
}
