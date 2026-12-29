import { FormEvent, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { AuthMode } from '../utils/collectionRouting';
import { useAuth } from '../contexts/AuthContext';
import { EMAIL_REGEX } from '../lib/customerStore';

interface AuthPageProps {
  mode: AuthMode;
  onChangeMode: (mode: AuthMode) => void;
  onAuthenticated: () => void;
  onReturnHome: () => void;
  notice?: string;
}

export function AuthPage({
  mode,
  onChangeMode,
  onAuthenticated,
  onReturnHome,
  notice,
}: AuthPageProps) {
  const {
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    requestPasswordReset,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    onChangeMode(nextMode);
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      onAuthenticated();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanedEmail = email.trim();
    if (!EMAIL_REGEX.test(cleanedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot-password') {
      setLoading(true);
      try {
        await requestPasswordReset(cleanedEmail);
        setSuccessMessage(
          `If an account exists for ${cleanedEmail}, a password reset link has been sent.`
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to send password reset email.'
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setErrorMessage('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setErrorMessage('Password must be at least 8 characters and include both letters and numbers.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }

      setLoading(true);
      try {
        const result = await registerWithEmail(fullName.trim(), cleanedEmail, password);
        if (result.verificationSent) {
          setSuccessMessage(
            `Account created. A verification link was sent to ${cleanedEmail}.`
          );
        }
        onAuthenticated();
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Login
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(cleanedEmail, password);
      onAuthenticated();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'register'
      ? 'Create Account.'
      : mode === 'forgot-password'
        ? 'Reset Access.'
        : 'Client Sign In.';

  const subtitle =
    mode === 'register'
      ? 'Register your private VANTA client profile to manage addresses, saved pieces, and order history.'
      : mode === 'forgot-password'
        ? 'Enter your account email and we will send a password reset link.'
        : 'Access your private archive, saved delivery addresses, wishlist, and orders.';

  return (
    <div className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      <section className="bg-[#080808] pt-24 pb-12 text-[#F2F0EB] md:pt-32 md:pb-16">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex items-center justify-between border-b border-[#F2F0EB]/14 pb-6">
            <button
              type="button"
              onClick={onReturnHome}
              className="inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Editorial</span>
            </button>
            <span className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7]">
              Private Client Space
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8"
          >
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
              Account
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.8rem,6vw,5.2rem)] font-bold uppercase leading-[0.88] text-[#F2F0EB]">
              {title}
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#B6B0A7]">
              {subtitle}
            </p>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1600px] px-5 py-12 md:px-10 md:py-16 lg:px-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            {notice && (
              <div className="mb-6 border border-[#111111]/18 bg-[#EAE6DE] px-5 py-3.5 text-xs text-[#2C2A27]">
                {notice}
              </div>
            )}

            {mode !== 'forgot-password' && (
              <div className="mb-8 flex gap-6 border-b border-[#111111]/14 text-[11px] font-medium uppercase tracking-[0.18em]">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`pb-3.5 transition-colors ${
                    mode === 'login'
                      ? 'border-b-2 border-[#111111] text-[#111111]'
                      : 'text-[#595651] hover:text-[#111111]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`pb-3.5 transition-colors ${
                    mode === 'register'
                      ? 'border-b-2 border-[#111111] text-[#111111]'
                      : 'text-[#595651] hover:text-[#111111]'
                  }`}
                >
                  Register
                </button>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mb-6 border border-[#7A2E2A]/40 bg-[#F8EAE8] px-5 py-3.5 text-xs font-medium leading-relaxed text-[#6A2E2A]"
              >
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="mb-6 border border-[#111111]/25 bg-[#EAE6DE] px-5 py-3.5 text-xs leading-relaxed text-[#111111]"
              >
                {successMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-fullName"
                    className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                  >
                    Full Name *
                  </label>
                  <input
                    id="auth-fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] placeholder-[#595651]/65 outline-none focus:border-[#111111]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                >
                  Email Address *
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] placeholder-[#595651]/65 outline-none focus:border-[#111111]"
                />
              </div>

              {mode !== 'forgot-password' && (
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                    >
                      Password *
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot-password')}
                        className="text-[10px] uppercase tracking-[0.14em] text-[#595651] underline underline-offset-4 hover:text-[#111111]"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative mt-2">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
                      className="w-full border-b border-[#111111]/30 bg-transparent py-2.5 pr-10 text-sm text-[#111111] placeholder-[#595651]/65 outline-none focus:border-[#111111]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-[#595651] hover:text-[#111111]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#595651]"
                  >
                    Confirm Password *
                  </label>
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-2 w-full border-b border-[#111111]/30 bg-transparent py-2.5 text-sm text-[#111111] placeholder-[#595651]/65 outline-none focus:border-[#111111]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="inline-flex h-12 w-full items-center justify-center gap-2.5 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] disabled:cursor-wait disabled:opacity-60"
              >
                <span>
                  {loading
                    ? mode === 'register'
                      ? 'Creating Account…'
                      : mode === 'forgot-password'
                        ? 'Sending Link…'
                        : 'Signing In…'
                    : mode === 'register'
                      ? 'Create Account'
                      : mode === 'forgot-password'
                        ? 'Send Reset Link'
                        : 'Sign In'}
                </span>
                {!loading && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </form>

            {mode === 'forgot-password' ? (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="mt-6 inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] underline underline-offset-4 hover:opacity-65"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Sign In</span>
              </button>
            ) : (
              <div className="mt-8">
                <div className="flex items-center gap-4 text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                  <span className="h-px flex-1 bg-[#111111]/15" />
                  <span>Or continue with</span>
                  <span className="h-px flex-1 bg-[#111111]/15" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading || googleLoading}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-3 border border-[#111111]/30 bg-transparent text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-60"
                >
                  <span>{googleLoading ? 'Opening Google…' : 'Continue with Google'}</span>
                </button>
              </div>
            )}
          </div>

          <aside className="lg:col-span-5 lg:col-start-8">
            <div className="border border-[#111111]/16 bg-[#EAE6DE] p-7 md:p-9">
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#595651]">
                Private Archive Access
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold uppercase leading-none text-[#111111]">
                One Account, Every Drop.
              </h2>
              <ul className="mt-6 space-y-3 border-t border-[#111111]/14 pt-6 text-sm leading-relaxed text-[#3B3935]">
                <li>Verified per-customer order history isolated to your account.</li>
                <li>Saved delivery addresses ready for one-tap checkout selection.</li>
                <li>Wishlist synchronized across Collection, Product, and Lookbook views.</li>
                <li>Profile and contact preferences secured via Firebase Authentication.</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
