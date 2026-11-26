import { useState } from 'react';
import type { FormEvent } from 'react';
import { formatDecimal } from '../lib/airwise.ts';
import type { AirWisePlan, CpcbBandId } from '../lib/airwise.ts';
import { AqiScaleBar } from './AqiScaleBar.tsx';

export interface GeminiSummaryState {
  status: 'idle' | 'loading' | 'gemini' | 'fallback';
  text?: string;
}

export interface FollowUpItem {
  id: string;
  question: string;
  answer: string;
}

interface PlanResultsProps {
  plan: AirWisePlan | null;
  geminiSummary: GeminiSummaryState;
  followUpHistory: FollowUpItem[];
  followUpLoading: boolean;
  followUpError: string | null;
  onAskFollowUp: (question: string) => Promise<void>;
}

const BAND_SURFACE_STYLES: Record<
  CpcbBandId,
  { surface: string; border: string; accentText: string; labelText: string }
> = {
  good: {
    surface: 'bg-[#F2FBF5]',
    border: 'border-[#B7E4C7]',
    accentText: 'text-[#14532D]',
    labelText: 'text-[#166534]',
  },
  satisfactory: {
    surface: 'bg-[#F7FDE9]',
    border: 'border-[#D3EC9B]',
    accentText: 'text-[#365314]',
    labelText: 'text-[#3F6212]',
  },
  moderate: {
    surface: 'bg-[#FEFCE8]',
    border: 'border-[#F2DF86]',
    accentText: 'text-[#713F12]',
    labelText: 'text-[#854D0E]',
  },
  poor: {
    surface: 'bg-[#FFF6ED]',
    border: 'border-[#F8CBA0]',
    accentText: 'text-[#7C2D12]',
    labelText: 'text-[#9A3412]',
  },
  'very-poor': {
    surface: 'bg-[#FEF2F2]',
    border: 'border-[#F5B7B1]',
    accentText: 'text-[#7F1D1D]',
    labelText: 'text-[#991B1B]',
  },
  severe: {
    surface: 'bg-[#FDF2F5]',
    border: 'border-[#EBAAC0]',
    accentText: 'text-[#5C0E23]',
    labelText: 'text-[#7F1D1D]',
  },
};

const SUGGESTED_QUESTIONS = [
  'When should we open windows to air out the house?',
  'How do I check CADR on an air purifier box?',
  'Why avoid frying or vacuuming today?',
];

export function PlanResults({
  plan,
  geminiSummary,
  followUpHistory,
  followUpLoading,
  followUpError,
  onAskFollowUp,
}: PlanResultsProps) {
  const [question, setQuestion] = useState('');

  async function handleFollowUpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || followUpLoading) {
      return;
    }
    await onAskFollowUp(trimmed);
    setQuestion('');
  }

  async function handleQuickQuestion(prompt: string) {
    if (followUpLoading) {
      return;
    }
    setQuestion('');
    await onAskFollowUp(prompt);
  }

  if (!plan) {
    return (
      <div
        aria-live="polite"
        className="bg-white border border-[#DCE1DC] rounded-2xl p-6 sm:p-8"
      >
        <h2 className="text-xl font-bold text-[#141C1A]">
          Your family plan will appear here
        </h2>
        <p className="mt-2 text-sm text-[#4A5854] leading-relaxed">
          Enter today&apos;s India CPCB AQI, commute details, and main room area to compute your CPCB health band, low-emission routine, US EPA indoor air hacks, air cleaner CADR size, and commute CO₂ impact.
        </p>
      </div>
    );
  }

  const bandStyle = BAND_SURFACE_STYLES[plan.cpcbBand.id];

  return (
    <div aria-live="polite" aria-atomic="false" className="space-y-6">
      {/* 1. CPCB Band Focal Card */}
      <section
        aria-labelledby="cpcb-band-heading"
        className={`rounded-2xl border p-5 sm:p-6 ${bandStyle.surface} ${bandStyle.border}`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4A5854]">
              India CPCB National AQI · Range {plan.cpcbBand.min}–{plan.cpcbBand.max}
            </p>
            <h2
              id="cpcb-band-heading"
              className={`mt-1 text-2xl sm:text-3xl font-bold tracking-tight ${bandStyle.accentText}`}
            >
              {plan.cpcbBand.label}
            </h2>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-medium text-[#4A5854]">Today&apos;s AQI</p>
            <p
              className={`text-4xl sm:text-5xl font-bold font-mono tabular-nums leading-none mt-0.5 ${bandStyle.accentText}`}
            >
              {plan.input.aqi}
            </p>
          </div>
        </div>

        <p className={`mt-4 text-base font-medium leading-relaxed ${bandStyle.labelText}`}>
          {plan.cpcbBand.statement}
        </p>

        <AqiScaleBar aqi={plan.input.aqi} activeBandId={plan.cpcbBand.id} />
      </section>

      {/* 2. Written by Gemini / Fallback Card */}
      <section
        aria-labelledby="gemini-summary-heading"
        className="bg-white border border-[#DCE1DC] rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="gemini-summary-heading"
            className="text-base font-bold text-[#141C1A]"
          >
            {geminiSummary.status === 'fallback'
              ? 'Plan generated by rules only'
              : 'Written by Gemini'}
          </h2>
          <span className="text-xs text-[#4A5854]">
            {geminiSummary.status === 'gemini'
              ? '3-sentence family brief · verified against rule numbers'
              : geminiSummary.status === 'loading'
                ? 'Checking numbers and summarizing...'
                : 'Deterministic rules active'}
          </span>
        </div>

        <div className="mt-3">
          {geminiSummary.status === 'loading' && (
            <div className="space-y-2" aria-busy="true">
              <div className="h-4 w-full rounded bg-[#EEF1EE] animate-pulse" />
              <div className="h-4 w-11/12 rounded bg-[#EEF1EE] animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-[#EEF1EE] animate-pulse" />
            </div>
          )}

          {geminiSummary.status === 'gemini' && geminiSummary.text && (
            <p className="text-[15px] text-[#1D2926] leading-relaxed">
              {geminiSummary.text}
            </p>
          )}

          {geminiSummary.status === 'fallback' && (
            <p className="text-sm text-[#4A5854] leading-relaxed">
              Plan generated by rules only. Every guidance item and figure below comes directly from the deterministic CPCB, US EPA, AHAM, and India GHG Program rules.
            </p>
          )}
        </div>
      </section>

      {/* 3. Deterministic Rule-Based Action Plan */}
      <section
        aria-label="Rule-based family action plan"
        className="bg-white border border-[#DCE1DC] rounded-2xl divide-y divide-[#E6EAE6]"
      >
        {/* 01. Low-Emission Routine */}
        <div id="routine" className="p-5 sm:p-6 scroll-mt-20">
          <p className="text-xs font-medium text-[#4A5854]">
            01 · Daily outdoor routine
          </p>
          <h3 className="mt-1 text-lg font-bold text-[#141C1A]">
            {plan.routine.headline}
          </h3>
          <p className="mt-2 text-sm sm:text-[15px] text-[#24322E] leading-relaxed">
            {plan.routine.activityAdvice}
          </p>

          {plan.routine.sensitivePersonAdvice && (
            <div className="mt-4 pt-3.5 border-t border-[#EDF0ED]">
              <p className="text-xs font-semibold text-[#9A3412]">
                Sensitive household member note
              </p>
              <p className="mt-1 text-sm text-[#1F2E2A] leading-relaxed">
                {plan.routine.sensitivePersonAdvice}
              </p>
            </div>
          )}
        </div>

        {/* 02. Indoor Air Hacks (US EPA) & Air Cleaner CADR */}
        <div id="indoor" className="p-5 sm:p-6 scroll-mt-20">
          <p className="text-xs font-medium text-[#4A5854]">
            02 · Indoor air hacks · US EPA &amp; AHAM
          </p>
          <h3 className="mt-1 text-lg font-bold text-[#141C1A]">
            Cleaner indoor air for your main room
          </h3>

          <ul className="mt-3 space-y-3 text-sm sm:text-[15px] text-[#24322E] leading-relaxed">
            <li>
              <span className="font-semibold text-[#141C1A]">
                Windows and doors:{' '}
              </span>
              {plan.indoor.windowsAdvice}
            </li>

            {plan.indoor.indoorSmokeAdvice && (
              <li>
                <span className="font-semibold text-[#141C1A]">
                  Indoor burning sources:{' '}
                </span>
                {plan.indoor.indoorSmokeAdvice}
              </li>
            )}

            {plan.indoor.cookingCleaningAdvice && (
              <li>
                <span className="font-semibold text-[#141C1A]">
                  Cooking and cleaning:{' '}
                </span>
                {plan.indoor.cookingCleaningAdvice}
              </li>
            )}
          </ul>

          {/* Air cleaner CADR sizing block (flat hairline separation, no nested card borders) */}
          <div className="mt-5 pt-4 border-t border-[#E6EAE6]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-[#141C1A]">
                Minimum air cleaner particle CADR
              </p>
              <p className="text-xs text-[#4A5854] font-mono tabular-nums">
                {plan.indoor.roomSizeM2} m² ({formatDecimal(plan.indoor.roomSizeSqFt, 1)} sq ft) · {plan.indoor.ceilingHeightFt} ft ceiling
              </p>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-[#4A5854]">EPA / AHAM rule (cfm)</p>
                <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-[#0F6B5E]">
                  {formatDecimal(plan.indoor.minCadrCfm, 1)}{' '}
                  <span className="text-sm font-medium text-[#4A5854]">cfm</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-[#4A5854]">Metric rating (m³/h)</p>
                <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-[#141C1A]">
                  {formatDecimal(plan.indoor.minCadrM3h, 1)}{' '}
                  <span className="text-sm font-medium text-[#4A5854]">m³/h</span>
                </p>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-[#4A5854]">
              Computed using the EPA/AHAM two-thirds rule: (room m² × 10.764) × 2/3, and m³/h = cfm × 1.699.
            </p>
          </div>
        </div>

        {/* 03. Sustainable Commute & Impact */}
        <div id="commute" className="p-5 sm:p-6 scroll-mt-20">
          <p className="text-xs font-medium text-[#4A5854]">
            03 · Sustainable commute · India GHG Program
          </p>
          <h3 className="mt-1 text-lg font-bold text-[#141C1A]">
            {plan.commute.modeLabel} ·{' '}
            <span className="font-mono tabular-nums">
              {plan.commute.oneWayKm} km
            </span>{' '}
            one-way
          </h3>

          {plan.commute.hasCo2Calculation &&
          plan.commute.dailyPerPersonKgCo2 !== null &&
          plan.commute.ifThreeSharedPerPersonKgCo2 !== null &&
          plan.commute.savingIfThreeShareKgCo2 !== null ? (
            <>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#4A5854]">
                    Your daily round-trip share ({plan.commute.peopleSharing}{' '}
                    {plan.commute.peopleSharing === 1 ? 'person' : 'people'})
                  </p>
                  <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-[#141C1A]">
                    {formatDecimal(plan.commute.dailyPerPersonKgCo2, 2)}{' '}
                    <span className="text-sm font-medium text-[#4A5854]">
                      kg CO₂/day
                    </span>
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#4A5854]">
                    Daily saving if 3 people shared
                  </p>
                  <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-[#0F6B5E]">
                    {formatDecimal(plan.commute.savingIfThreeShareKgCo2, 2)}{' '}
                    <span className="text-sm font-medium text-[#4A5854]">
                      kg CO₂/day
                    </span>
                  </p>
                </div>
              </div>

              <p className="mt-3 text-sm text-[#24322E] leading-relaxed">
                {plan.commute.summaryText}
              </p>

              <p className="mt-2.5 text-xs text-[#4A5854]">
                India GHG Program factor: {plan.commute.factorKgPerKm} kg CO₂/km ({plan.commute.vehicleDescription}) × {plan.commute.oneWayKm} km × 2 ÷ {plan.commute.peopleSharing}.
                {plan.commute.mode === 'two-wheeler'
                  ? ' Note: for safe daily commuting, switching to metro, bus, or a shared carpool is safer than carrying extra riders on a two-wheeler.'
                  : ''}
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-sm sm:text-[15px] text-[#24322E] leading-relaxed">
              {plan.commute.summaryText}
            </p>
          )}
        </div>
      </section>

      {/* 4. Optional Follow-Up Q&A Box */}
      <section
        aria-labelledby="followup-heading"
        className="bg-white border border-[#DCE1DC] rounded-2xl p-5 sm:p-6"
      >
        <h2
          id="followup-heading"
          className="text-base font-bold text-[#141C1A]"
        >
          Ask a follow-up about your plan
        </h2>
        <p className="mt-1 text-xs text-[#4A5854]">
          Gemini answers only from your computed plan and CPCB / US EPA guidance. It will tell you when it does not know and will not provide medical advice.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((item) => (
            <button
              key={item}
              type="button"
              disabled={followUpLoading}
              onClick={() => handleQuickQuestion(item)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#1F2E2A] bg-[#F2F5F2] hover:bg-[#E5ECE7] disabled:opacity-50 rounded-lg transition-colors text-left cursor-pointer"
            >
              {item}
            </button>
          ))}
        </div>

        <form onSubmit={handleFollowUpSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="followup-question-input" className="sr-only">
            Ask a follow-up about your plan
          </label>
          <input
            id="followup-question-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={500}
            placeholder="Ask a follow-up about your plan..."
            className="flex-1 min-h-[46px] rounded-xl border border-[#CBD3CC] hover:border-[#9AA79D] px-3.5 py-2.5 text-sm text-[#141C1A] bg-white"
          />
          <button
            type="submit"
            disabled={followUpLoading || !question.trim()}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#141C1A] hover:bg-[#263531] disabled:opacity-50 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {followUpLoading ? 'Asking...' : 'Ask Gemini'}
          </button>
        </form>

        <div aria-live="polite" className="mt-4 space-y-3">
          {followUpError && (
            <p
              role="alert"
              className="rounded-xl border border-[#F3B7B2] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]"
            >
              {followUpError}
            </p>
          )}

          {followUpHistory.map((entry) => (
            <div
              key={entry.id}
              className="pt-3.5 border-t border-[#E6EAE6] space-y-1.5"
            >
              <p className="text-xs font-semibold text-[#4A5854]">
                Q: {entry.question}
              </p>
              <p className="text-sm text-[#1D2926] leading-relaxed">
                {entry.answer}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
