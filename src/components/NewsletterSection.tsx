import { FormEvent, useState } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import { subscribeToNewsletter } from '../lib/newsletterStore';

interface NewsletterSectionProps {
  subscribedEmail: string | null;
  onSubscribe: (email: string, status: 'subscribed' | 'already-subscribed') => void;
  onResetSubscription?: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function NewsletterSection({
  subscribedEmail,
  onSubscribe,
  onResetSubscription,
}: NewsletterSectionProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned) {
      setError('Please enter your email address.');
      return;
    }
    if (!EMAIL_RE.test(cleaned)) {
      setError('Please enter a valid email address (e.g. name@domain.com).');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const result = await subscribeToNewsletter(cleaned, 'homepage');
      if (result.status === 'subscribed') {
        void fetch('/api/newsletter/welcome', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: result.email }),
        }).catch(() => undefined);
      }
      onSubscribe(result.email, result.status);
      setEmail('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save your subscription right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="newsletter"
      aria-labelledby="newsletter-heading"
      className="relative overflow-hidden border-t border-[#F2F0EB]/12 bg-[#141414] py-20 text-[#F2F0EB] md:py-28 lg:py-32"
    >
      <div className="editorial-grain pointer-events-none absolute inset-0 opacity-35" />
      <div className="relative mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <span className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
              Private Access · Releases
            </span>
            <h2
              id="newsletter-heading"
              className="mt-4 max-w-2xl font-display text-[clamp(2.75rem,6vw,5.25rem)] font-bold uppercase leading-[0.9] tracking-[-0.015em] text-[#F2F0EB] [text-wrap:balance]"
            >
              Get In Before Everyone Else.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-[#B6B0A7]">
              First access to new drops, campaigns, and everything happening at VANTA.
            </p>
          </div>

          <div className="lg:col-span-5">
            {subscribedEmail ? (
              <div
                role="status"
                className="flex items-start justify-between gap-4 border-t border-b border-[#F2F0EB]/22 py-6"
              >
                <div className="flex items-start gap-4">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center bg-[#F2F0EB] text-[#080808]">
                    <Check className="h-3.5 w-3.5 stroke-[2.2]" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]">
                      You are on the list.
                    </p>
                    <p className="mt-1.5 text-sm text-[#B6B0A7]">
                      Your preference for{' '}
                      <span className="text-[#F2F0EB]">{subscribedEmail}</span> is saved in our
                      subscriber registry for upcoming seasonal drops.
                    </p>
                    {onResetSubscription && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(subscribedEmail);
                          onResetSubscription();
                        }}
                        className="mt-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#B6B0A7] underline underline-offset-4 transition-colors hover:text-[#F2F0EB]"
                      >
                        Subscribe Another Email
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                <label
                  htmlFor="vanta-newsletter-email"
                  className="block text-[11px] uppercase tracking-[0.2em] text-[#B6B0A7]"
                >
                  Email Address
                </label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1 border-b border-[#F2F0EB]/35 pb-2 transition-colors focus-within:border-[#F2F0EB]">
                    <input
                      id="vanta-newsletter-email"
                      type="email"
                      value={email}
                      disabled={submitting}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="your.name@email.com"
                      autoComplete="email"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'newsletter-error' : undefined}
                      className="w-full bg-transparent text-base text-[#F2F0EB] placeholder-[#A39D94] outline-none disabled:opacity-60"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group inline-flex h-12 shrink-0 items-center justify-center gap-3 whitespace-nowrap bg-[#F2F0EB] px-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#B6B0A7] disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Saving…</span>
                      </>
                    ) : (
                      <>
                        <span>Subscribe</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                </div>

                {error && (
                  <p id="newsletter-error" role="alert" className="text-xs text-[#E6A29E]">
                    {error}
                  </p>
                )}

                <p className="text-[11px] text-[#B8B2A8]">
                  Saved securely in our database for seasonal release alerts only. Email broadcasts activate once a mailing provider is connected.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
