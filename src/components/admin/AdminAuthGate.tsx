import { FormEvent, useState } from 'react';
import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface AdminAuthGateProps {
  mode: 'loading' | 'unauthenticated' | 'unverified' | 'forbidden';
  onReturnStorefront: () => void;
  onVerifiedRefresh: () => void;
}

export function AdminAuthGate({
  mode,
  onReturnStorefront,
  onVerifiedRefresh,
}: AdminAuthGateProps) {
  const {
    user,
    signInWithGoogle,
    signInWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
    signOutUser,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter both email address and password.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setError(null);
    try {
      await resendVerificationEmail();
      setNotice('Verification email sent. Confirm the link, then refresh status.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification email.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setError(null);
    try {
      await refreshAuthUser();
      onVerifiedRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh status.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080808] px-5 py-16 text-[#F2F0EB]">
      <div className="w-full max-w-md border border-[#F2F0EB]/15 bg-[#101010] p-8 md:p-10">
        <div className="flex items-center justify-between border-b border-[#F2F0EB]/12 pb-5">
          <div>
            <p className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#F2F0EB]">
              VANTA
            </p>
            <p className="mt-1 font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#B6B0A7]">
              Operations Console
            </p>
          </div>
          {mode === 'forbidden' ? (
            <ShieldAlert className="h-5 w-5 text-[#D17B74]" />
          ) : (
            <Lock className="h-5 w-5 text-[#B6B0A7]" />
          )}
        </div>

        {mode === 'loading' && (
          <div className="py-12 text-center">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#B6B0A7]">
              Verifying administrator session…
            </p>
          </div>
        )}

        {mode === 'unauthenticated' && (
          <div className="mt-7">
            <h1 className="font-display text-3xl font-bold uppercase leading-none">
              Restricted Access
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B6B0A7]">
              Sign in with an authorized VANTA administrator account. Permissions are enforced server-side by Firestore security rules.
            </p>

            {error && (
              <div className="mt-5 border border-[#D17B74]/40 bg-[#7A2E2A]/20 px-4 py-3 text-xs leading-relaxed text-[#F2C7C3]">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleSignIn()}
              className="mt-6 h-11 w-full bg-[#F2F0EB] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#DDD8CE] disabled:opacity-50"
            >
              {busy ? 'Authorizing…' : 'Continue with Google'}
            </button>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#F2F0EB]/12" />
              <span className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#898989]">
                or email
              </span>
              <span className="h-px flex-1 bg-[#F2F0EB]/12" />
            </div>

            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] text-[#B6B0A7]">
                  Admin Email
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full border border-[#F2F0EB]/20 bg-transparent px-3 text-sm text-[#F2F0EB] placeholder-[#898989] outline-none focus:border-[#F2F0EB]"
                  placeholder="admin@vanta-archive.in"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] text-[#B6B0A7]">
                  Password
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 h-10 w-full border border-[#F2F0EB]/20 bg-transparent px-3 text-sm text-[#F2F0EB] placeholder-[#898989] outline-none focus:border-[#F2F0EB]"
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full border border-[#F2F0EB]/35 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808] disabled:opacity-50"
              >
                {busy ? 'Signing In…' : 'Sign In'}
              </button>
            </form>
          </div>
        )}

        {mode === 'unverified' && (
          <div className="mt-7">
            <h1 className="font-display text-3xl font-bold uppercase leading-none">
              Email Verification Required
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B6B0A7]">
              You are signed in as <span className="text-[#F2F0EB]">{user?.email}</span>, but server-side security rules require a verified email before granting admin access.
            </p>
            {error && (
              <p className="mt-4 border border-[#D17B74]/40 bg-[#7A2E2A]/20 px-3 py-2 text-xs text-[#F2C7C3]">
                {error}
              </p>
            )}
            {notice && (
              <p className="mt-4 border border-[#F2F0EB]/20 bg-[#F2F0EB]/10 px-3 py-2 text-xs text-[#F2F0EB]">
                {notice}
              </p>
            )}
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRefresh()}
                className="h-11 w-full bg-[#F2F0EB] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] hover:bg-[#DDD8CE]"
              >
                I Verified — Refresh Status
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResend()}
                className="h-11 w-full border border-[#F2F0EB]/30 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] hover:bg-[#F2F0EB]/10"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="h-10 w-full text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7] hover:text-[#F2F0EB]"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {mode === 'forbidden' && (
          <div className="mt-7">
            <h1 className="font-display text-3xl font-bold uppercase leading-none text-[#F2F0EB]">
              Unauthorized Account
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B6B0A7]">
              The account <span className="text-[#F2F0EB]">{user?.email}</span> does not hold an active VANTA administrator role. Contact the store owner to grant access in Firestore (`/admins`).
            </p>
            <div className="mt-7 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="h-11 w-full bg-[#F2F0EB] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#DDD8CE]"
              >
                Sign Out &amp; Switch Account
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onReturnStorefront}
          className="mt-7 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to Storefront</span>
        </button>
      </div>
    </div>
  );
}
