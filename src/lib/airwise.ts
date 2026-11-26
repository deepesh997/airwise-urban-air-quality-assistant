export type CommuteMode =
  | 'car'
  | 'two-wheeler'
  | 'bus'
  | 'metro'
  | 'cycle'
  | 'walk';

export type CpcbBandId =
  | 'good'
  | 'satisfactory'
  | 'moderate'
  | 'poor'
  | 'very-poor'
  | 'severe';

export interface AirWiseRawInput {
  aqi: string;
  commuteMode: CommuteMode;
  commuteKm: string;
  peopleSharing: string;
  roomSizeM2: string;
  hasSensitivePerson: boolean;
  burnsIndoorSmoke: boolean;
}

export interface AirWiseInput {
  aqi: number;
  commuteMode: CommuteMode;
  commuteKm: number;
  peopleSharing: number;
  roomSizeM2: number;
  hasSensitivePerson: boolean;
  burnsIndoorSmoke: boolean;
}

export interface ValidationErrors {
  aqi?: string;
  commuteMode?: string;
  commuteKm?: string;
  peopleSharing?: string;
  roomSizeM2?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationErrors;
  parsed?: AirWiseInput;
}

export interface CpcbBand {
  id: CpcbBandId;
  label: string;
  min: number;
  max: number;
  statement: string;
}

export interface RoutineGuidance {
  activityLevel: 'normal' | 'lighter' | 'indoor-focused';
  headline: string;
  activityAdvice: string;
  sensitivePersonAdvice: string | null;
}

export interface IndoorAirGuidance {
  keepWindowsClosed: boolean;
  windowsAdvice: string;
  indoorSmokeAdvice: string | null;
  cookingCleaningAdvice: string | null;
  roomSizeM2: number;
  roomSizeSqFt: number;
  minCadrCfm: number;
  minCadrM3h: number;
  ceilingHeightFt: number;
}

export interface CommuteImpact {
  mode: CommuteMode;
  modeLabel: string;
  hasCo2Calculation: boolean;
  vehicleDescription: string | null;
  factorKgPerKm: number | null;
  oneWayKm: number;
  roundTripKm: number;
  peopleSharing: number;
  dailyVehicleKgCo2: number | null;
  dailyPerPersonKgCo2: number | null;
  ifThreeSharedPerPersonKgCo2: number | null;
  savingIfThreeShareKgCo2: number | null;
  alreadyAtOrAboveThree: boolean;
  summaryText: string;
}

export interface AirWisePlan {
  input: AirWiseInput;
  cpcbBand: CpcbBand;
  routine: RoutineGuidance;
  indoor: IndoorAirGuidance;
  commute: CommuteImpact;
  serializedForModel: string;
}

export const VALID_COMMUTE_MODES: readonly CommuteMode[] = [
  'car',
  'two-wheeler',
  'bus',
  'metro',
  'cycle',
  'walk',
] as const;

export const COMMUTE_MODE_LABELS: Record<CommuteMode, string> = {
  car: 'Car',
  'two-wheeler': 'Two-wheeler',
  bus: 'Bus',
  metro: 'Metro',
  cycle: 'Cycle',
  walk: 'Walk',
};

export const CPCB_BANDS: readonly CpcbBand[] = [
  {
    id: 'good',
    label: 'Good',
    min: 0,
    max: 50,
    statement: 'Minimal impact',
  },
  {
    id: 'satisfactory',
    label: 'Satisfactory',
    min: 51,
    max: 100,
    statement: 'Minor breathing discomfort to sensitive people',
  },
  {
    id: 'moderate',
    label: 'Moderate',
    min: 101,
    max: 200,
    statement:
      'Breathing discomfort to people with lung disease, asthma and heart disease',
  },
  {
    id: 'poor',
    label: 'Poor',
    min: 201,
    max: 300,
    statement: 'Breathing discomfort to most people on prolonged exposure',
  },
  {
    id: 'very-poor',
    label: 'Very Poor',
    min: 301,
    max: 400,
    statement: 'Respiratory illness on prolonged exposure',
  },
  {
    id: 'severe',
    label: 'Severe',
    min: 401,
    max: 500,
    statement:
      'Affects healthy people and seriously impacts those with existing diseases',
  },
] as const;

export const INDIA_GHG_FACTORS = {
  car: {
    kgPerKm: 0.14,
    description: 'petrol hatchback under 1400cc',
  },
  'two-wheeler': {
    kgPerKm: 0.0319,
    description: 'motorcycle under 125cc',
  },
} as const;

const SQM_TO_SQFT = 10.764;
const EPA_AHAM_TWO_THIRDS = 2 / 3;
const CFM_TO_M3H = 1.699;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatDecimal(value: number, decimals: number): string {
  return value.toFixed(decimals);
}

export function validateAirWiseInput(raw: AirWiseRawInput): ValidationResult {
  const errors: ValidationErrors = {};

  // Today's AQI: whole number 0-500
  const trimmedAqi = raw.aqi.trim();
  const parsedAqi = Number(trimmedAqi);
  if (trimmedAqi === '') {
    errors.aqi = "Enter today's AQI on the India CPCB scale (0 to 500).";
  } else if (!Number.isFinite(parsedAqi) || !Number.isInteger(parsedAqi)) {
    errors.aqi = 'AQI must be a whole number between 0 and 500.';
  } else if (parsedAqi < 0 || parsedAqi > 500) {
    errors.aqi = 'AQI must be between 0 and 500 on the India CPCB scale.';
  }

  // Commute mode
  if (!VALID_COMMUTE_MODES.includes(raw.commuteMode)) {
    errors.commuteMode = 'Select a valid commute mode.';
  }

  // One-way commute km
  const trimmedKm = raw.commuteKm.trim();
  const parsedKm = Number(trimmedKm);
  if (trimmedKm === '') {
    errors.commuteKm = 'Enter your one-way commute distance in km (use 0 if staying home).';
  } else if (!Number.isFinite(parsedKm) || parsedKm < 0) {
    errors.commuteKm = 'One-way commute distance must be 0 or greater.';
  } else if (parsedKm > 300) {
    errors.commuteKm = 'Enter a daily one-way commute distance of 300 km or less.';
  }

  // Number of people sharing the vehicle
  const trimmedPeople = raw.peopleSharing.trim();
  const parsedPeople = Number(trimmedPeople);
  if (trimmedPeople === '') {
    errors.peopleSharing = 'Enter the number of people sharing the vehicle (at least 1).';
  } else if (!Number.isFinite(parsedPeople) || !Number.isInteger(parsedPeople)) {
    errors.peopleSharing = 'Number of people sharing must be a whole number.';
  } else if (parsedPeople < 1 || parsedPeople > 20) {
    errors.peopleSharing = 'Number of people sharing must be between 1 and 20.';
  }

  // Main room size in m2
  const trimmedRoom = raw.roomSizeM2.trim();
  const parsedRoom = Number(trimmedRoom);
  if (trimmedRoom === '') {
    errors.roomSizeM2 = 'Enter your main room floor area in m² (for example, 20).';
  } else if (!Number.isFinite(parsedRoom) || parsedRoom <= 0) {
    errors.roomSizeM2 = 'Main room size must be greater than 0 m².';
  } else if (parsedRoom > 500) {
    errors.roomSizeM2 = 'Enter a realistic main room size of 500 m² or less.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    parsed: {
      aqi: parsedAqi,
      commuteMode: raw.commuteMode,
      commuteKm: parsedKm,
      peopleSharing: parsedPeople,
      roomSizeM2: parsedRoom,
      hasSensitivePerson: Boolean(raw.hasSensitivePerson),
      burnsIndoorSmoke: Boolean(raw.burnsIndoorSmoke),
    },
  };
}

export function getCpcbBand(aqi: number): CpcbBand {
  if (!Number.isFinite(aqi) || aqi < 0 || aqi > 500) {
    throw new RangeError('AQI must be between 0 and 500.');
  }
  const matched = CPCB_BANDS.find((band) => aqi >= band.min && aqi <= band.max);
  if (!matched) {
    throw new RangeError('AQI must fall within a valid CPCB band (0-500).');
  }
  return matched;
}

export function computeRoutineGuidance(
  aqi: number,
  hasSensitivePerson: boolean,
): RoutineGuidance {
  let activityLevel: RoutineGuidance['activityLevel'];
  let headline: string;
  let activityAdvice: string;

  if (aqi > 200) {
    activityLevel = 'indoor-focused';
    headline = 'Shorter outdoor trips and indoor exercise';
    activityAdvice =
      'Take shorter outdoor trips and shift to indoor exercise while pollution stays elevated.';
  } else if (aqi >= 101) {
    activityLevel = 'lighter';
    headline = 'Lighter outdoor activity';
    activityAdvice =
      'Switch to lighter outdoor activity instead of prolonged strenuous exertion outdoors.';
  } else {
    activityLevel = 'normal';
    headline = 'Normal daily activity';
    activityAdvice =
      'Normal outdoor activity is suitable today for most household members.';
  }

  const sensitivePersonAdvice =
    hasSensitivePerson && aqi > 50
      ? "Because a child, older adult, or someone with asthma or a heart condition is at home, follow your doctor's advice and watch closely for symptoms."
      : null;

  return {
    activityLevel,
    headline,
    activityAdvice,
    sensitivePersonAdvice,
  };
}

export function computeIndoorAirGuidance(
  aqi: number,
  roomSizeM2: number,
  hasSensitivePerson: boolean,
  burnsIndoorSmoke: boolean,
): IndoorAirGuidance {
  const keepWindowsClosed = aqi > 200 || (aqi > 100 && hasSensitivePerson);

  const windowsAdvice = keepWindowsClosed
    ? 'Keep windows and doors closed while outdoor air is bad (go somewhere cooler if it gets too hot indoors), and open windows to air out the home when outdoor air improves.'
    : 'You can use natural ventilation when outdoor air feels fresh, and close windows briefly if local street smoke or dust spikes.';

  const indoorSmokeAdvice = burnsIndoorSmoke
    ? 'Avoid added indoor burning. US EPA guidance names candles and wood or gas stoves as indoor particle sources; incense and mosquito coils are similar burning sources.'
    : null;

  const cookingCleaningAdvice =
    aqi > 100
      ? 'Avoid frying, broiling, and vacuuming on high-pollution days, as they add or stir up fine indoor particles.'
      : null;

  const rawSqFt = roomSizeM2 * SQM_TO_SQFT;
  const rawCadrCfm = rawSqFt * EPA_AHAM_TWO_THIRDS;
  const rawCadrM3h = rawCadrCfm * CFM_TO_M3H;

  return {
    keepWindowsClosed,
    windowsAdvice,
    indoorSmokeAdvice,
    cookingCleaningAdvice,
    roomSizeM2,
    roomSizeSqFt: roundTo(rawSqFt, 1),
    minCadrCfm: roundTo(rawCadrCfm, 1),
    minCadrM3h: roundTo(rawCadrM3h, 1),
    ceilingHeightFt: 8,
  };
}

export function computeCommuteImpact(
  mode: CommuteMode,
  oneWayKm: number,
  peopleSharing: number,
): CommuteImpact {
  const modeLabel = COMMUTE_MODE_LABELS[mode];
  const roundTripKm = roundTo(oneWayKm * 2, 2);

  if (mode === 'car' || mode === 'two-wheeler') {
    const factor = INDIA_GHG_FACTORS[mode];
    const rawVehicleRoundTrip = factor.kgPerKm * oneWayKm * 2;
    const rawPerPerson = rawVehicleRoundTrip / peopleSharing;
    const rawIfThreeShare = rawVehicleRoundTrip / 3;
    const rawSaving = Math.max(0, rawPerPerson - rawIfThreeShare);

    const dailyVehicleKgCo2 = roundTo(rawVehicleRoundTrip, 2);
    const dailyPerPersonKgCo2 = roundTo(rawPerPerson, 2);
    const ifThreeSharedPerPersonKgCo2 = roundTo(rawIfThreeShare, 2);
    const savingIfThreeShareKgCo2 = roundTo(rawSaving, 2);
    const alreadyAtOrAboveThree = peopleSharing >= 3;

    let summaryText: string;
    if (oneWayKm === 0) {
      summaryText = `With a 0 km round trip, daily commute emissions are 0.00 kg CO2 per person.`;
    } else if (peopleSharing < 3) {
      summaryText = `Your daily round-trip share is ${formatDecimal(dailyPerPersonKgCo2, 2)} kg CO2 per person (${formatDecimal(dailyVehicleKgCo2, 2)} kg CO2 for the vehicle split among ${peopleSharing}). If 3 people shared, your share would drop to ${formatDecimal(ifThreeSharedPerPersonKgCo2, 2)} kg CO2, saving ${formatDecimal(savingIfThreeShareKgCo2, 2)} kg CO2 per day.`;
    } else if (peopleSharing === 3) {
      summaryText = `Sharing with 3 people keeps your daily round-trip share at ${formatDecimal(dailyPerPersonKgCo2, 2)} kg CO2 per person (${formatDecimal(dailyVehicleKgCo2, 2)} kg CO2 total for the vehicle), with 0.00 kg CO2 additional saving compared with a 3-person split.`;
    } else {
      summaryText = `Sharing with ${peopleSharing} people keeps your daily round-trip share at ${formatDecimal(dailyPerPersonKgCo2, 2)} kg CO2 per person, already lower than a 3-person share (${formatDecimal(ifThreeSharedPerPersonKgCo2, 2)} kg CO2 per person).`;
    }

    return {
      mode,
      modeLabel,
      hasCo2Calculation: true,
      vehicleDescription: factor.description,
      factorKgPerKm: factor.kgPerKm,
      oneWayKm,
      roundTripKm,
      peopleSharing,
      dailyVehicleKgCo2,
      dailyPerPersonKgCo2,
      ifThreeSharedPerPersonKgCo2,
      savingIfThreeShareKgCo2,
      alreadyAtOrAboveThree,
      summaryText,
    };
  }

  // Public transport and active travel: explicitly NO CO2 numbers
  return {
    mode,
    modeLabel,
    hasCo2Calculation: false,
    vehicleDescription: null,
    factorKgPerKm: null,
    oneWayKm,
    roundTripKm,
    peopleSharing,
    dailyVehicleKgCo2: null,
    dailyPerPersonKgCo2: null,
    ifThreeSharedPerPersonKgCo2: null,
    savingIfThreeShareKgCo2: null,
    alreadyAtOrAboveThree: false,
    summaryText:
      'Public transport and active travel are lower-emission than driving alone.',
  };
}

export function serializePlanForModel(
  input: AirWiseInput,
  cpcbBand: CpcbBand,
  routine: RoutineGuidance,
  indoor: IndoorAirGuidance,
  commute: CommuteImpact,
): string {
  const lines: string[] = [
    `Today's AQI: ${input.aqi} (CPCB Band: ${cpcbBand.label}, range ${cpcbBand.min} to ${cpcbBand.max}).`,
    `CPCB Health Impact Statement: ${cpcbBand.statement}.`,
    `Low-Emission Routine: ${routine.activityAdvice}`,
  ];

  if (routine.sensitivePersonAdvice) {
    lines.push(`Sensitive Household Member Guidance: ${routine.sensitivePersonAdvice}`);
  }

  lines.push(`Windows and Ventilation (US EPA): ${indoor.windowsAdvice}`);

  if (indoor.indoorSmokeAdvice) {
    lines.push(`Indoor Burning Guidance (US EPA): ${indoor.indoorSmokeAdvice}`);
  }

  if (indoor.cookingCleaningAdvice) {
    lines.push(`Cooking and Cleaning Guidance (US EPA): ${indoor.cookingCleaningAdvice}`);
  }

  lines.push(
    `Air Cleaner Sizing (EPA/AHAM two-thirds rule, ${indoor.ceilingHeightFt} ft ceiling): For a ${indoor.roomSizeM2} m² main room (${formatDecimal(indoor.roomSizeSqFt, 1)} sq ft), minimum particle CADR is ${formatDecimal(indoor.minCadrCfm, 1)} cfm (${formatDecimal(indoor.minCadrM3h, 1)} m³/h).`,
  );

  if (commute.hasCo2Calculation && commute.dailyPerPersonKgCo2 !== null) {
    lines.push(
      `Commute (${commute.modeLabel}, ${commute.oneWayKm} km one-way, ${commute.roundTripKm} km round trip, ${commute.peopleSharing} sharing): ${commute.summaryText}`,
    );
  } else {
    lines.push(
      `Commute (${commute.modeLabel}, ${commute.oneWayKm} km one-way): ${commute.summaryText}`,
    );
  }

  return lines.join('\n');
}

export function buildAirWisePlan(input: AirWiseInput): AirWisePlan {
  const cpcbBand = getCpcbBand(input.aqi);
  const routine = computeRoutineGuidance(input.aqi, input.hasSensitivePerson);
  const indoor = computeIndoorAirGuidance(
    input.aqi,
    input.roomSizeM2,
    input.hasSensitivePerson,
    input.burnsIndoorSmoke,
  );
  const commute = computeCommuteImpact(
    input.commuteMode,
    input.commuteKm,
    input.peopleSharing,
  );
  const serializedForModel = serializePlanForModel(
    input,
    cpcbBand,
    routine,
    indoor,
    commute,
  );

  return {
    input,
    cpcbBand,
    routine,
    indoor,
    commute,
    serializedForModel,
  };
}
