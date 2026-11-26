import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  buildAirWisePlan,
  validateAirWiseInput,
} from './lib/airwise.ts';
import type {
  AirWisePlan,
  AirWiseRawInput,
  ValidationErrors,
} from './lib/airwise.ts';
import { validateGeminiSummaryNumbers } from './lib/numberGuard.ts';
import { PlanForm } from './components/PlanForm.tsx';
import { PlanResults } from './components/PlanResults.tsx';
import type {
  FollowUpItem,
  GeminiSummaryState,
} from './components/PlanResults.tsx';

const DEFAULT_RAW_INPUT: AirWiseRawInput = {
  aqi: '285',
  commuteMode: 'car',
  commuteKm: '12',
  peopleSharing: '1',
  roomSizeM2: '20',
  hasSensitivePerson: true,
  burnsIndoorSmoke: false,
};

export default function App() {
  const [formValues, setFormValues] =
    useState<AirWiseRawInput>(DEFAULT_RAW_INPUT);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [plan, setPlan] = useState<AirWisePlan | null>(null);
  const [geminiSummary, setGeminiSummary] = useState<GeminiSummaryState>({
    status: 'idle',
  });
  const [followUpHistory, setFollowUpHistory] = useState<FollowUpItem[]>([]);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const summaryRequestIdRef = useRef(0);

  const fetchGeminiSummary = useCallback(async (computedPlan: AirWisePlan) => {
    const requestId = ++summaryRequestIdRef.current;
    setGeminiSummary({ status: 'loading' });

    try {
      const response = await fetch('/api/plan/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: computedPlan.input }),
      });

      if (requestId !== summaryRequestIdRef.current) {
        return;
      }

      if (!response.ok) {
        setGeminiSummary({ status: 'fallback' });
        return;
      }

      const data = (await response.json()) as {
        status?: string;
        text?: string;
      };

      if (data.status === 'gemini' && typeof data.text === 'string') {
        // Double-check numeric guardrail client-side as defense in depth
        const check = validateGeminiSummaryNumbers(
          data.text,
          computedPlan.serializedForModel,
        );
        if (check.valid) {
          setGeminiSummary({ status: 'gemini', text: data.text });
          return;
        }
      }

      setGeminiSummary({ status: 'fallback' });
    } catch {
      if (requestId === summaryRequestIdRef.current) {
        setGeminiSummary({ status: 'fallback' });
      }
    }
  }, []);

  const runPlanForRawInput = useCallback(
    (raw: AirWiseRawInput) => {
      const validation = validateAirWiseInput(raw);
      if (!validation.valid || !validation.parsed) {
        setErrors(validation.errors);
        return;
      }

      setErrors({});
      const computed = buildAirWisePlan(validation.parsed);
      setPlan(computed);
      setFollowUpHistory([]);
      setFollowUpError(null);
      void fetchGeminiSummary(computed);
    },
    [fetchGeminiSummary],
  );

  useEffect(() => {
    runPlanForRawInput(DEFAULT_RAW_INPUT);
  }, [runPlanForRawInput]);

  function handleFieldChange<K extends keyof AirWiseRawInput>(
    field: K,
    value: AirWiseRawInput[K],
  ) {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as keyof ValidationErrors];
        return next;
      });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runPlanForRawInput(formValues);
  }

  function handleApplyPreset(preset: AirWiseRawInput) {
    setFormValues(preset);
    runPlanForRawInput(preset);
  }

  function handleReset() {
    setFormValues(DEFAULT_RAW_INPUT);
    runPlanForRawInput(DEFAULT_RAW_INPUT);
  }

  async function handleAskFollowUp(question: string) {
    if (!plan) {
      return;
    }

    setFollowUpLoading(true);
    setFollowUpError(null);

    try {
      const response = await fetch('/api/plan/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: plan.input,
          question,
        }),
      });

      const data = (await response.json()) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok || !data.answer) {
        setFollowUpError(
          data.error ?? 'Could not get an answer right now. Please try again.',
        );
        return;
      }

      setFollowUpHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          question,
          answer: data.answer!,
        },
        ...prev,
      ]);
    } catch {
      setFollowUpError(
        'Unable to reach Gemini right now. Please check your connection and try again.',
      );
    } finally {
      setFollowUpLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F5] text-[#141C1A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#0F6B5E] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* 3-zone top bar */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#DCE1DC]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <a
            href="#main-content"
            className="text-lg font-display font-bold tracking-tight text-[#141C1A] whitespace-nowrap shrink-0"
          >
            AirWise
          </a>

          <nav
            aria-label="Plan sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A5854]"
          >
            <a
              href="#planner"
              className="hover:text-[#141C1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Planner
            </a>
            <a
              href="#routine"
              className="hover:text-[#141C1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Routine
            </a>
            <a
              href="#indoor"
              className="hover:text-[#141C1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Indoor Air
            </a>
            <a
              href="#commute"
              className="hover:text-[#141C1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Commute
            </a>
          </nav>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#141C1A] hover:bg-[#263531] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset Plan
          </button>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10"
      >
        <div className="max-w-2xl mb-6 sm:mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141C1A] text-balance">
            Winter smog guidance for Indian households
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#4A5854] leading-relaxed">
            Turn today&apos;s CPCB AQI into practical outdoor routines, US EPA indoor air protection, exact air cleaner CADR sizing, and lower-emission commute choices.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-5">
            <PlanForm
              values={formValues}
              errors={errors}
              isSubmitting={geminiSummary.status === 'loading'}
              onChange={handleFieldChange}
              onSubmit={handleSubmit}
              onApplyPreset={handleApplyPreset}
            />
          </div>

          <div className="lg:col-span-7">
            <PlanResults
              plan={plan}
              geminiSummary={geminiSummary}
              followUpHistory={followUpHistory}
              followUpLoading={followUpLoading}
              followUpError={followUpError}
              onAskFollowUp={handleAskFollowUp}
            />
          </div>
        </div>
      </main>

      <footer className="mt-12 border-t border-[#DCE1DC] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-[#4A5854]">
          <p className="leading-relaxed">
            <span className="font-semibold text-[#141C1A]">Sources:</span>{' '}
            CPCB National AQI · US EPA air cleaner guide and indoor exposure guidance · AHAM · India GHG Program
          </p>
          <p className="font-semibold text-[#141C1A] whitespace-nowrap shrink-0">
            General information, not medical advice.
          </p>
        </div>
      </footer>
    </div>
  );
}
