import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { ProductCategory, StylePreferences } from '../types';
import {
  BUDGET_PRESETS,
  CATEGORY_PREFERENCE_OPTIONS,
  EMPTY_STYLE_PREFERENCES,
  PREFERRED_COLOR_OPTIONS,
  PREFERRED_FIT_OPTIONS,
  STYLE_OPTIONS,
} from '../utils/recommendations';

interface StylePreferencesSectionProps {
  preferences: StylePreferences;
  onSave: (next: StylePreferences) => Promise<void> | void;
  persistenceNote: string;
  compact?: boolean;
  theme?: 'dark' | 'light';
}

export function StylePreferencesSection({
  preferences,
  onSave,
  persistenceNote,
  compact = false,
  theme = 'dark',
}: StylePreferencesSectionProps) {
  const isLight = theme === 'light';
  const [draft, setDraft] = useState<StylePreferences>(preferences);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

  const toggleItem = <T extends string>(list: T[], item: T): T[] =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    setSavedBanner(null);
    try {
      await onSave({
        ...draft,
        updatedAt: new Date().toISOString(),
      });
      setSavedBanner('Style preferences updated.');
      window.setTimeout(() => setSavedBanner(null), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save style preferences.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const empty = { ...EMPTY_STYLE_PREFERENCES, updatedAt: new Date().toISOString() };
    setDraft(empty);
    setSaving(true);
    setErrorMsg(null);
    setSavedBanner(null);
    try {
      await onSave(empty);
      setSavedBanner('Style preferences cleared.');
      window.setTimeout(() => setSavedBanner(null), 3000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to clear preferences.'
      );
    } finally {
      setSaving(false);
    }
  };

  const headingText = isLight ? 'text-[#111111]' : 'text-[#F2F0EB]';
  const bodyText = isLight ? 'text-[#3B3935]' : 'text-[#B6B0A7]';
  const mutedText = isLight ? 'text-[#4B4742]' : 'text-[#B8B2A8]';
  const borderLine = isLight ? 'border-[#111111]/15' : 'border-[#F2F0EB]/14';
  const activeBtn = isLight
    ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
    : 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808]';
  const idleBtn = isLight
    ? 'border-[#111111]/20 text-[#111111]/85 hover:border-[#111111]/60'
    : 'border-[#F2F0EB]/18 text-[#F2F0EB]/85 hover:border-[#F2F0EB]/50';
  const activeChip = isLight
    ? 'border-[#111111] bg-[#111111]/10 text-[#111111]'
    : 'border-[#F2F0EB] bg-[#F2F0EB]/12 text-[#F2F0EB]';
  const idleChip = isLight
    ? 'border-[#111111]/20 text-[#595651] hover:border-[#111111]/55 hover:text-[#111111]'
    : 'border-[#F2F0EB]/18 text-[#B6B0A7] hover:border-[#F2F0EB]/45 hover:text-[#F2F0EB]';

  return (
    <div className={compact ? 'space-y-8' : 'space-y-10'}>
      <div className={`border-b ${borderLine} pb-5`}>
        <div className={`text-[11px] uppercase tracking-[0.22em] ${mutedText}`}>
          Optional Personalisation
        </div>
        <h2 className={`mt-2 font-display text-2xl font-semibold uppercase tracking-[0.04em] md:text-3xl ${headingText}`}>
          Style Profile
        </h2>
        <p className={`mt-2 max-w-2xl text-sm leading-relaxed ${bodyText}`}>
          Refine recommendations and AI styling notes around your silhouette, palette, and
          target budget. Shopping never requires completing this profile.
        </p>
        <p className={`mt-2 text-[11px] uppercase tracking-[0.16em] ${mutedText}`}>
          {persistenceNote}
        </p>
      </div>

      {/* Aesthetics / Style Direction */}
      <div className="space-y-4">
        <div className={`text-[11px] uppercase tracking-[0.2em] ${bodyText}`}>
          01 / Dressing Direction
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {STYLE_OPTIONS.map((style) => {
            const active = draft.styles.includes(style);
            return (
              <button
                key={style}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    styles: toggleItem(prev.styles, style),
                  }))
                }
                className={`flex items-center justify-between border px-4 py-3 text-left text-xs uppercase tracking-[0.14em] transition-colors ${
                  active ? activeBtn : idleBtn
                }`}
              >
                <span>{style}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Palette */}
      <div className="space-y-4">
        <div className={`text-[11px] uppercase tracking-[0.2em] ${bodyText}`}>
          02 / Preferred Palette
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {PREFERRED_COLOR_OPTIONS.map((color) => {
            const active = draft.preferredColors.includes(color.value);
            return (
              <button
                key={color.value}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    preferredColors: toggleItem(prev.preferredColors, color.value),
                  }))
                }
                className={`flex items-center gap-2.5 border px-3.5 py-3 text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors ${
                  active ? activeChip : idleChip
                }`}
              >
                <span
                  className={`h-3.5 w-3.5 shrink-0 border ${isLight ? 'border-[#111111]/30' : 'border-[#F2F0EB]/35'}`}
                  style={{ backgroundColor: color.hex }}
                />
                <span className="truncate">{color.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fit */}
      <div className="space-y-4">
        <div className={`text-[11px] uppercase tracking-[0.2em] ${bodyText}`}>
          03 / Silhouette & Fit
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {PREFERRED_FIT_OPTIONS.map((fit) => {
            const active = draft.preferredFits.includes(fit.value);
            return (
              <button
                key={fit.value}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    preferredFits: toggleItem(prev.preferredFits, fit.value),
                  }))
                }
                className={`flex items-center justify-between border px-4 py-3 text-left text-xs uppercase tracking-[0.14em] transition-colors ${
                  active ? activeBtn : idleBtn
                }`}
              >
                <span>{fit.label}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-4">
        <div className={`text-[11px] uppercase tracking-[0.2em] ${bodyText}`}>
          04 / Focus Categories
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {CATEGORY_PREFERENCE_OPTIONS.map((cat) => {
            const active = draft.preferredCategories.includes(cat.value);
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    preferredCategories: toggleItem<ProductCategory>(
                      prev.preferredCategories,
                      cat.value
                    ),
                  }))
                }
                className={`flex items-center justify-between border px-4 py-3 text-left text-xs uppercase tracking-[0.14em] transition-colors ${
                  active ? activeBtn : idleBtn
                }`}
              >
                <span>{cat.label}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Budget Ceiling */}
      <div className="space-y-4">
        <div className={`text-[11px] uppercase tracking-[0.2em] ${bodyText}`}>
          05 / Per-Garment Budget Preference
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {BUDGET_PRESETS.map((preset) => {
            const active = draft.budgetMaxInr === preset.value;
            return (
              <button
                key={String(preset.value)}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, budgetMaxInr: preset.value }))
                }
                className={`border px-4 py-3 text-center text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors ${
                  active ? activeBtn : idleChip
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status + Actions */}
      {errorMsg && (
        <div
          className={`border px-4 py-3 text-xs ${
            isLight
              ? 'border-[#7A2E2A]/40 bg-[#F8EAE8] text-[#6A2E2A]'
              : 'border-[#F28B82]/50 bg-[#F28B82]/10 text-[#F2F0EB]'
          }`}
        >
          {errorMsg}
        </div>
      )}
      {savedBanner && (
        <div
          className={`border px-4 py-3 text-xs uppercase tracking-[0.14em] ${
            isLight
              ? 'border-[#111111]/25 bg-[#EAE6DE] text-[#111111]'
              : 'border-[#F2F0EB]/30 bg-[#F2F0EB]/8 text-[#F2F0EB]'
          }`}
        >
          {savedBanner}
        </div>
      )}

      <div className={`flex flex-wrap items-center justify-between gap-4 border-t ${borderLine} pt-6`}>
        <button
          type="button"
          onClick={() => void handleReset()}
          disabled={saving}
          className={`inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] transition-colors disabled:opacity-50 ${
            isLight ? 'text-[#4B4742] hover:text-[#111111]' : 'text-[#B8B2A8] hover:text-[#F2F0EB]'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Clear Profile</span>
        </button>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className={`border px-8 py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] transition-colors disabled:opacity-50 ${
            isLight
              ? 'border-[#111111] bg-[#111111] text-[#F2F0EB] hover:bg-transparent hover:text-[#111111]'
              : 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808] hover:bg-transparent hover:text-[#F2F0EB]'
          }`}
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>
    </div>
  );
}
