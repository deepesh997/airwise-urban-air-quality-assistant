import type { FormEvent } from 'react';
import {
  COMMUTE_MODE_LABELS,
  VALID_COMMUTE_MODES,
} from '../lib/airwise.ts';
import type {
  AirWiseRawInput,
  CommuteMode,
  ValidationErrors,
} from '../lib/airwise.ts';

interface PlanFormProps {
  values: AirWiseRawInput;
  errors: ValidationErrors;
  isSubmitting: boolean;
  onChange: <K extends keyof AirWiseRawInput>(
    field: K,
    value: AirWiseRawInput[K],
  ) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onApplyPreset: (preset: AirWiseRawInput) => void;
}

const SAMPLE_PRESETS: Array<{ label: string; values: AirWiseRawInput }> = [
  {
    label: 'Winter Morning · 360 AQI',
    values: {
      aqi: '360',
      commuteMode: 'car',
      commuteKm: '12',
      peopleSharing: '1',
      roomSizeM2: '20',
      hasSensitivePerson: true,
      burnsIndoorSmoke: true,
    },
  },
  {
    label: 'Moderate Day · 155 AQI',
    values: {
      aqi: '155',
      commuteMode: 'two-wheeler',
      commuteKm: '8',
      peopleSharing: '1',
      roomSizeM2: '16',
      hasSensitivePerson: false,
      burnsIndoorSmoke: false,
    },
  },
  {
    label: 'Metro Commute · 435 AQI',
    values: {
      aqi: '435',
      commuteMode: 'metro',
      commuteKm: '15',
      peopleSharing: '1',
      roomSizeM2: '24',
      hasSensitivePerson: true,
      burnsIndoorSmoke: false,
    },
  },
];

export function PlanForm({
  values,
  errors,
  isSubmitting,
  onChange,
  onSubmit,
  onApplyPreset,
}: PlanFormProps) {
  const errorEntries = Object.entries(errors).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );

  const isMotorized =
    values.commuteMode === 'car' || values.commuteMode === 'two-wheeler';

  return (
    <section
      id="planner"
      aria-labelledby="planner-heading"
      className="bg-white border border-[#DCE1DC] rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-5">
        <h2
          id="planner-heading"
          className="text-xl font-bold tracking-tight text-[#141C1A]"
        >
          Today&apos;s household details
        </h2>
        <p className="mt-1 text-sm text-[#4A5854]">
          Enter local AQI and daily routine to compute deterministic CPCB, US EPA, and India GHG guidance.
        </p>
      </div>

      {/* Interactive sample presets */}
      <div className="mb-6">
        <p className="text-xs font-medium text-[#4A5854] mb-2">
          Quick sample scenarios
        </p>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onApplyPreset(preset.values)}
              className="min-h-[40px] px-3 py-2 text-xs font-medium text-[#1F2E2A] bg-[#F2F5F2] hover:bg-[#E5ECE7] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {errorEntries.length > 0 && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 rounded-xl border border-[#F3B7B2] bg-[#FEF3F2] p-4 text-sm text-[#912018]"
        >
          <p className="font-semibold">
            Please fix {errorEntries.length}{' '}
            {errorEntries.length === 1 ? 'input' : 'inputs'} before generating your plan:
          </p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            {errorEntries.map(([field, message]) => (
              <li key={field}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {/* Today's AQI */}
        <div>
          <label
            htmlFor="aqi-input"
            className="block text-sm font-semibold text-[#141C1A]"
          >
            Today&apos;s AQI (0–500, India CPCB scale)
          </label>
          <p id="aqi-hint" className="mt-0.5 text-xs text-[#4A5854]">
            Check your city&apos;s CPCB National AQI bulletin or SAMEER app.
          </p>
          <input
            id="aqi-input"
            name="aqi"
            type="number"
            inputMode="numeric"
            min={0}
            max={500}
            step={1}
            value={values.aqi}
            onChange={(e) => onChange('aqi', e.target.value)}
            aria-invalid={Boolean(errors.aqi)}
            aria-describedby={errors.aqi ? 'aqi-error aqi-hint' : 'aqi-hint'}
            placeholder="e.g. 285"
            className={`mt-2 w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base font-mono tabular-nums text-[#141C1A] bg-white transition-colors ${
              errors.aqi
                ? 'border-[#D92D20] bg-[#FFFBFA]'
                : 'border-[#CBD3CC] hover:border-[#9AA79D]'
            }`}
          />
          {errors.aqi && (
            <p id="aqi-error" className="mt-1.5 text-xs font-medium text-[#B42318]">
              {errors.aqi}
            </p>
          )}
        </div>

        {/* Commute mode */}
        <fieldset className="border-0 p-0 m-0">
          <legend className="block text-sm font-semibold text-[#141C1A]">
            Commute mode
          </legend>
          <p id="commute-mode-hint" className="mt-0.5 text-xs text-[#4A5854]">
            CO₂ estimates apply to car and two-wheeler trips using India GHG Program factors.
          </p>
          <div
            className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2"
            role="radiogroup"
            aria-describedby="commute-mode-hint"
          >
            {VALID_COMMUTE_MODES.map((mode: CommuteMode) => {
              const selected = values.commuteMode === mode;
              return (
                <label
                  key={mode}
                  className={`min-h-[46px] flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium cursor-pointer transition-colors select-none whitespace-nowrap ${
                    selected
                      ? 'border-[#0F6B5E] bg-[#ECF5F3] text-[#0B4F45] font-semibold'
                      : 'border-[#D4DCD5] bg-white text-[#24322E] hover:bg-[#F5F8F6]'
                  }`}
                >
                  <input
                    type="radio"
                    name="commuteMode"
                    value={mode}
                    checked={selected}
                    onChange={() => onChange('commuteMode', mode)}
                    className="sr-only"
                  />
                  <span>{COMMUTE_MODE_LABELS[mode]}</span>
                </label>
              );
            })}
          </div>
          {errors.commuteMode && (
            <p className="mt-1.5 text-xs font-medium text-[#B42318]">
              {errors.commuteMode}
            </p>
          )}
        </fieldset>

        {/* Commute km & People sharing */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="commute-km-input"
              className="block text-sm font-semibold text-[#141C1A]"
            >
              One-way commute (km)
            </label>
            <input
              id="commute-km-input"
              name="commuteKm"
              type="number"
              inputMode="decimal"
              min={0}
              max={300}
              step="0.5"
              value={values.commuteKm}
              onChange={(e) => onChange('commuteKm', e.target.value)}
              aria-invalid={Boolean(errors.commuteKm)}
              aria-describedby={errors.commuteKm ? 'commute-km-error' : undefined}
              placeholder="e.g. 12"
              className={`mt-2 w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base font-mono tabular-nums text-[#141C1A] bg-white transition-colors ${
                errors.commuteKm
                  ? 'border-[#D92D20] bg-[#FFFBFA]'
                  : 'border-[#CBD3CC] hover:border-[#9AA79D]'
              }`}
            />
            {errors.commuteKm && (
              <p
                id="commute-km-error"
                className="mt-1.5 text-xs font-medium text-[#B42318]"
              >
                {errors.commuteKm}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="people-sharing-input"
              className="block text-sm font-semibold text-[#141C1A]"
            >
              People sharing vehicle
            </label>
            <input
              id="people-sharing-input"
              name="peopleSharing"
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              step={1}
              value={values.peopleSharing}
              onChange={(e) => onChange('peopleSharing', e.target.value)}
              aria-invalid={Boolean(errors.peopleSharing)}
              aria-describedby={
                errors.peopleSharing
                  ? 'people-sharing-error people-sharing-hint'
                  : 'people-sharing-hint'
              }
              placeholder="e.g. 1"
              className={`mt-2 w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base font-mono tabular-nums text-[#141C1A] bg-white transition-colors ${
                errors.peopleSharing
                  ? 'border-[#D92D20] bg-[#FFFBFA]'
                  : 'border-[#CBD3CC] hover:border-[#9AA79D]'
              }`}
            />
            <p id="people-sharing-hint" className="mt-1 text-xs text-[#4A5854]">
              {isMotorized
                ? 'Includes the driver.'
                : 'Used for car and two-wheeler sharing estimates.'}
            </p>
            {errors.peopleSharing && (
              <p
                id="people-sharing-error"
                className="mt-1 text-xs font-medium text-[#B42318]"
              >
                {errors.peopleSharing}
              </p>
            )}
          </div>
        </div>

        {/* Main room size */}
        <div>
          <label
            htmlFor="room-size-input"
            className="block text-sm font-semibold text-[#141C1A]"
          >
            Main room size (m²)
          </label>
          <p id="room-size-hint" className="mt-0.5 text-xs text-[#4A5854]">
            Floor area of your main living room or bedroom (for EPA/AHAM air cleaner CADR sizing).
          </p>
          <input
            id="room-size-input"
            name="roomSizeM2"
            type="number"
            inputMode="decimal"
            min={1}
            max={500}
            step="0.5"
            value={values.roomSizeM2}
            onChange={(e) => onChange('roomSizeM2', e.target.value)}
            aria-invalid={Boolean(errors.roomSizeM2)}
            aria-describedby={
              errors.roomSizeM2
                ? 'room-size-error room-size-hint'
                : 'room-size-hint'
            }
            placeholder="e.g. 20"
            className={`mt-2 w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base font-mono tabular-nums text-[#141C1A] bg-white transition-colors ${
              errors.roomSizeM2
                ? 'border-[#D92D20] bg-[#FFFBFA]'
                : 'border-[#CBD3CC] hover:border-[#9AA79D]'
            }`}
          />
          {errors.roomSizeM2 && (
            <p
              id="room-size-error"
              className="mt-1.5 text-xs font-medium text-[#B42318]"
            >
              {errors.roomSizeM2}
            </p>
          )}
        </div>

        {/* Household Checkboxes */}
        <div className="pt-2 border-t border-[#E6EAE6] space-y-3">
          <label
            htmlFor="sensitive-person-checkbox"
            className="flex items-start gap-3 min-h-[48px] rounded-xl border border-[#DCE1DC] px-3.5 py-3 cursor-pointer hover:bg-[#F7F9F7] transition-colors"
          >
            <input
              id="sensitive-person-checkbox"
              name="hasSensitivePerson"
              type="checkbox"
              checked={values.hasSensitivePerson}
              onChange={(e) => onChange('hasSensitivePerson', e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-[#9AA79D] accent-[#0F6B5E] shrink-0 cursor-pointer"
            />
            <span className="text-sm font-medium text-[#141C1A] leading-snug">
              child, older adult, asthma or heart condition at home
            </span>
          </label>

          <label
            htmlFor="indoor-smoke-checkbox"
            className="flex items-start gap-3 min-h-[48px] rounded-xl border border-[#DCE1DC] px-3.5 py-3 cursor-pointer hover:bg-[#F7F9F7] transition-colors"
          >
            <input
              id="indoor-smoke-checkbox"
              name="burnsIndoorSmoke"
              type="checkbox"
              checked={values.burnsIndoorSmoke}
              onChange={(e) => onChange('burnsIndoorSmoke', e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-[#9AA79D] accent-[#0F6B5E] shrink-0 cursor-pointer"
            />
            <span className="text-sm font-medium text-[#141C1A] leading-snug">
              we burn incense, coils or similar indoors
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[48px] rounded-xl bg-[#0F6B5E] hover:bg-[#0B554B] active:scale-[0.99] disabled:opacity-60 px-5 py-3 text-sm font-semibold text-white transition-all cursor-pointer whitespace-nowrap"
        >
          {isSubmitting ? 'Updating Family Plan...' : 'Build Family Plan'}
        </button>
      </form>
    </section>
  );
}
