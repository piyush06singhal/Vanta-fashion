import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { Product, StylePreferences } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import {
  AiClientError,
  AiProductAssistResponse,
  requestAiProductAssist,
} from '../lib/aiClient';

interface ProductAiAssistantProps {
  product: Product;
  products: Product[];
  preferences?: StylePreferences | null;
  onSelectProduct: (product: Product) => void;
}

const QUICK_QUESTIONS = [
  'How should I style this piece?',
  'Sizing and fit guidance',
  'Layering options in Archive 04',
];

export function ProductAiAssistant({
  product,
  products,
  preferences,
  onSelectProduct,
}: ProductAiAssistantProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AiProductAssistResponse | null>(null);

  useEffect(() => {
    setQuestion('');
    setError(null);
    setResponse(null);
  }, [product.id]);

  const runAssist = async (promptOverride?: string) => {
    const q = (promptOverride ?? question).trim();
    setLoading(true);
    setError(null);
    try {
      const res = await requestAiProductAssist({
        productId: product.id,
        question: q,
        products,
        preferences,
      });
      setResponse(res);
    } catch (err) {
      setError(
        err instanceof AiClientError
          ? err.message
          : 'Unable to reach AI styling assistance right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const pairedProducts = (response?.pairingIds ?? [])
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <section className="border-t border-[#F2F0EB]/14 py-12 md:py-16">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#B8B2A8]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Garment Styling Assistant</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold uppercase tracking-[0.04em] text-[#F2F0EB] md:text-3xl">
            How to Style {product.name}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#B6B0A7]">
            Grounded strictly in verified fabric, GSM weight, per-SKU measurements (cm), fit
            notes, and live Archive 04 pieces.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runAssist('How should I style this piece?')}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 border border-[#F2F0EB]/35 px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808] disabled:opacity-50"
        >
          {loading ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>{response ? 'Refresh Guidance' : 'Generate Styling Notes'}</span>
        </button>
      </div>

      {/* Quick prompts + custom question input */}
      <div className="mt-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQuestion(q);
                void runAssist(q);
              }}
              disabled={loading}
              className="border border-[#F2F0EB]/18 px-3.5 py-2 text-[10px] uppercase tracking-[0.16em] text-[#B6B0A7] transition-colors hover:border-[#F2F0EB]/55 hover:text-[#F2F0EB] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!question.trim() || loading) return;
            void runAssist();
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={300}
            placeholder={`Ask about fit, layering, or pairings for ${product.name}...`}
            className="flex-1 border border-[#F2F0EB]/25 bg-[#131312] px-4 py-3 text-sm text-[#F2F0EB] placeholder-[#A39D94] outline-none transition-colors focus:border-[#F2F0EB]/70"
          />
          <button
            type="submit"
            disabled={!question.trim() || loading}
            className="inline-flex items-center justify-center gap-2 border border-[#F2F0EB] bg-[#F2F0EB] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-transparent hover:text-[#F2F0EB] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>

      {/* Honest Error state */}
      {error && (
        <div className="mt-6 flex items-start justify-between gap-4 border border-[#D7B36A]/40 bg-[#D7B36A]/8 px-4 py-3.5 text-xs text-[#F2F0EB]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D7B36A]" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void runAssist()}
            className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-[#F2F0EB] underline underline-offset-4"
          >
            Retry
          </button>
        </div>
      )}

      {/* Structured AI Output */}
      {response && (
        <div className="mt-8 grid grid-cols-1 gap-8 border border-[#F2F0EB]/18 bg-[#131312] p-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                {response.fallbackUsed
                  ? 'Spec-Based Guidance (Gemini Unavailable)'
                  : 'Editorial Direction · Gemini AI'}
              </div>
              {response.fallbackUsed && response.notice && (
                <p className="mt-2 border border-[#D7B36A]/45 bg-[#D7B36A]/10 px-3 py-2 text-[11px] leading-relaxed text-[#F2F0EB]">
                  {response.notice}
                </p>
              )}
              <p className="mt-2 text-sm leading-relaxed text-[#F2F0EB]">
                {response.answer}
              </p>
            </div>

            {response.stylingTips.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                  Styling Notes
                </div>
                <ul className="mt-2.5 space-y-2 border-t border-[#F2F0EB]/12 pt-3">
                  {response.stylingTips.map((tip, i) => (
                    <li
                      key={`${i}-${tip.slice(0, 12)}`}
                      className="flex items-start gap-3 text-xs leading-relaxed text-[#C4BEB4]"
                    >
                      <span className="font-mono-tabular text-[10px] text-[#B8B2A8]">
                        0{i + 1}
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="border-t border-[#F2F0EB]/12 pt-4">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                Fit & Sizing Guidance
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#C4BEB4]">
                {response.fitGuidance}
              </p>
              {response.limitationNote && (
                <p className="mt-2 text-[11px] leading-relaxed text-[#B8B2A8]">
                  Note: {response.limitationNote}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
              Recommended Archive Pairings
            </div>
            {pairedProducts.length === 0 ? (
              <p className="text-xs text-[#B8B2A8]">
                No specific cross-category pairings were returned for this prompt.
              </p>
            ) : (
              <div className="space-y-3">
                {pairedProducts.map((pair) => (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => onSelectProduct(pair)}
                    className="group flex w-full items-center gap-4 border border-[#F2F0EB]/16 bg-[#0D0D0D] p-2.5 text-left transition-colors hover:border-[#F2F0EB]/55"
                  >
                    <div className="h-20 w-16 shrink-0 overflow-hidden bg-[#1A1A1A]">
                      <EditorialImage
                        src={pair.primaryImage}
                        alt={pair.name}
                        objectPosition={pair.primaryObjectPosition}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-[#F2F0EB]">
                        {pair.name}
                      </div>
                      <div className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                        {pair.category} · {pair.gsm}
                      </div>
                      <div className="font-mono-tabular mt-1 text-xs text-[#C4BEB4]">
                        {formatInr(pair.priceInr)}
                      </div>
                    </div>
                    <ArrowUpRight className="mr-1 h-4 w-4 shrink-0 text-[#B8B2A8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F2F0EB]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
