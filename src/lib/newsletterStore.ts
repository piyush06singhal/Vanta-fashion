import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { NewsletterSource, NewsletterStatus, NewsletterSubscriber } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formatTs(value: unknown): { label: string; ms: number } {
  if (value instanceof Timestamp) {
    const d = value.toDate();
    return {
      label: d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      ms: d.getTime(),
    };
  }
  return { label: '', ms: 0 };
}

/**
 * Deterministic ID using SHA-256 hex digest of lowercase trimmed email
 * so customer email addresses never appear inside Firestore document IDs.
 */
export async function computeSubscriberId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 24);
  return `sub_${hex}`;
}

export async function subscribeToNewsletter(
  rawEmail: string,
  source: NewsletterSource = 'homepage'
): Promise<{ status: 'subscribed' | 'already-subscribed'; email: string; id: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || email.length > 160 || !EMAIL_RE.test(email)) {
    throw new Error('Please enter a valid email address (e.g. name@domain.com).');
  }

  const id = await computeSubscriberId(email);
  const ref = doc(db, 'newsletter_subscribers', id);

  try {
    await setDoc(ref, {
      id,
      email,
      status: 'subscribed',
      source,
      consent: true,
      subscribedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { status: 'subscribed', email, id };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    // Existing deterministic subscriber documents reject non-admin updates cleanly
    // because newsletter_subscribers restricts read/update to admins to prevent email enumeration.
    if (code === 'permission-denied') {
      return { status: 'already-subscribed', email, id };
    }
    throw new Error(
      err instanceof Error
        ? err.message
        : 'Unable to save your subscription right now. Please try again.'
    );
  }
}

export async function fetchNewsletterSubscribersAdmin(
  maxCount = 500
): Promise<NewsletterSubscriber[]> {
  if (!auth.currentUser) {
    throw new Error('Administrator sign-in required to view newsletter subscribers.');
  }
  const snap = await getDocs(query(collection(db, 'newsletter_subscribers'), limit(maxCount)));
  return snap.docs
    .map((d) => {
      const data = d.data();
      const subTs = formatTs(data.subscribedAt);
      const updTs = formatTs(data.updatedAt);
      const status: NewsletterStatus =
        data.status === 'unsubscribed' ? 'unsubscribed' : 'subscribed';
      const source: NewsletterSource =
        data.source === 'footer' || data.source === 'account' ? data.source : 'homepage';
      return {
        id: String(data.id ?? d.id),
        email: String(data.email ?? ''),
        status,
        source,
        consent: Boolean(data.consent),
        subscribedAt: subTs.label,
        subscribedAtMs: subTs.ms,
        updatedAt: updTs.label,
      };
    })
    .sort((a, b) => (b.subscribedAtMs ?? 0) - (a.subscribedAtMs ?? 0));
}

export async function updateNewsletterSubscriberStatusAdmin(
  id: string,
  status: NewsletterStatus
): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Administrator sign-in required.');
  }
  await updateDoc(doc(db, 'newsletter_subscribers', id), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteNewsletterSubscriberAdmin(id: string): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Administrator sign-in required.');
  }
  await deleteDoc(doc(db, 'newsletter_subscribers', id));
}
