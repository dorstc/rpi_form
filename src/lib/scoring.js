/**
 * Santhome Research Awards 2025–2026 — Shared Scoring Utility Module
 * St. Thomas College (Autonomous), Thrissur
 *
 * Exact implementation of the A–G lookup tables, category weights,
 * annualized project funding slab calculator, consultancy floor slab
 * calculator, and RPI formula rounded to 2 decimal places.
 */

export const TRACKS = Object.freeze({
  FACULTY: 'faculty',
  SCHOLAR: 'scholar',
});

export const CATEGORY_WEIGHTS = Object.freeze({
  A: 0.30,
  B: 0.25,
  C: 0.15,
  D: 0.10, // Faculty only
  E: 0.10,
  F: 0.10,
  G: 0.10, // Scholar only
});

export const CATEGORIES = Object.freeze({
  A: {
    code: 'A',
    name: 'Publications',
    weight: CATEGORY_WEIGHTS.A,
    weightLabel: '30%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'P1 = First/Corresponding author; P2 = Co-author. Book chapters award equal points for all authors. Do not duplicate Scopus/WoS indexed entries.',
  },
  B: {
    code: 'B',
    name: 'Research Projects & CSR Funding',
    weight: CATEGORY_WEIGHTS.B,
    weightLabel: '25%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'Annualized funding = Sanctioned Amount / Duration (years). External Travel Grant is Faculty only. Do not claim submission and sanction for the same proposal in the same period.',
  },
  C: {
    code: 'C',
    name: 'Innovation & Knowledge Transfer',
    weight: CATEGORY_WEIGHTS.C,
    weightLabel: '15%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'Claim highest patent stage only (do not double-claim Filed and Granted for the same patent). Consultancy awards 5 pts per completed ₹5,000.',
  },
  D: {
    code: 'D',
    name: 'Research Guidance & Capacity',
    weight: CATEGORY_WEIGHTS.D,
    weightLabel: '10%',
    tracks: [TRACKS.FACULTY],
    overlapNote: 'Applicable to Faculty track only.',
  },
  E: {
    code: 'E',
    name: 'Influence & Prestige',
    weight: CATEGORY_WEIGHTS.E,
    weightLabel: '10%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'Editorial/Reviewer points apply once per journal per annual assessment period.',
  },
  F: {
    code: 'F',
    name: 'Ecosystem Development & Mentorship',
    weight: CATEGORY_WEIGHTS.F,
    weightLabel: '10%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'MOOC/NPTEL and Research Infrastructure (≥ ₹20L) are applicable to Faculty only.',
  },
  G: {
    code: 'G',
    name: 'Scholar-Specific Achievements',
    weight: CATEGORY_WEIGHTS.G,
    weightLabel: '10%',
    tracks: [TRACKS.SCHOLAR],
    overlapNote:
      'Applicable to Scholar track only. Active Participation is once per annual period; High-Impact Pre-Submission is once (≥ 2 Q1/Q2 + ≥ 2 presentations within 5 yrs).',
  },
});

export const SCORING_LOOKUP = Object.freeze({
  A: {
    Q1_JOURNAL: {
      code: 'Q1_JOURNAL',
      label: 'Q1 Journal Publication',
      P1: 100,
      P2: 50,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    Q2_JOURNAL: {
      code: 'Q2_JOURNAL',
      label: 'Q2 Journal Publication',
      P1: 70,
      P2: 35,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    Q3_JOURNAL: {
      code: 'Q3_JOURNAL',
      label: 'Q3 Journal Publication',
      P1: 50,
      P2: 25,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    Q4_JOURNAL: {
      code: 'Q4_JOURNAL',
      label: 'Q4 Journal Publication',
      P1: 20,
      P2: 10,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    INTL_CONF: {
      code: 'INTL_CONF',
      label: 'International Conference Proceedings',
      P1: 20,
      P2: 10,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    NATL_CONF: {
      code: 'NATL_CONF',
      label: 'National Conference Proceedings',
      P1: 10,
      P2: 5,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    INTL_BOOK: {
      code: 'INTL_BOOK',
      label: 'International Book',
      P1: 100,
      P2: 50,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    NATL_BOOK: {
      code: 'NATL_BOOK',
      label: 'National Book',
      P1: 50,
      P2: 25,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    INTL_CHAPTER: {
      code: 'INTL_CHAPTER',
      label: 'International Book Chapter',
      P1: 20,
      P2: 20,
      equalForAllAuthors: true,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    NATL_CHAPTER: {
      code: 'NATL_CHAPTER',
      label: 'National Book Chapter',
      P1: 10,
      P2: 10,
      equalForAllAuthors: true,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  B: {
    MEGA_PROJECT: {
      code: 'MEGA_PROJECT',
      label: 'Mega Project (> ₹10L/yr)',
      PI: 200,
      CO_PI: 100,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    MAJOR_PROJECT: {
      code: 'MAJOR_PROJECT',
      label: 'Major Project (> ₹5L to ₹10L/yr)',
      PI: 100,
      CO_PI: 50,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    MINOR_PROJECT: {
      code: 'MINOR_PROJECT',
      label: 'Minor Project (₹1L to ₹5L/yr inclusive)',
      PI: 50,
      CO_PI: 25,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    MICRO_PROJECT: {
      code: 'MICRO_PROJECT',
      label: 'Micro Project (< ₹1L/yr)',
      PI: 25,
      CO_PI: 12,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    EXT_TRAVEL_GRANT_FAC: {
      code: 'EXT_TRAVEL_GRANT_FAC',
      label: 'External Travel Grant (Faculty Only)',
      PI: 40,
      CO_PI: 40,
      tracks: [TRACKS.FACULTY],
    },
    PROJECT_SUBMISSION: {
      code: 'PROJECT_SUBMISSION',
      label: 'Project Proposal Submission',
      PI: 10,
      CO_PI: 5,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  C: {
    GRANTED_PATENT: {
      code: 'GRANTED_PATENT',
      label: 'Granted Patent (Highest Stage Only)',
      points: 250,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    FILED_PATENT: {
      code: 'FILED_PATENT',
      label: 'Filed Patent',
      points: 50,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    CONSULTANCY: {
      code: 'CONSULTANCY',
      label: 'Consultancy (FLOOR(amount / 5000) * 5)',
      unitAmount: 5000,
      unitPoints: 5,
      isFormula: true,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    TECH_TRANSFER: {
      code: 'TECH_TRANSFER',
      label: 'Technology Transfer',
      points: 150,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  D: {
    PHD_AWARDED: {
      code: 'PHD_AWARDED',
      label: 'Ph.D. Awarded',
      points: 150,
      tracks: [TRACKS.FACULTY],
    },
    PHD_VACANCY_100: {
      code: 'PHD_VACANCY_100',
      label: 'Ph.D. Vacancy Filled (100%)',
      points: 10,
      tracks: [TRACKS.FACULTY],
    },
    PHD_VACANCY_50_TO_99: {
      code: 'PHD_VACANCY_50_TO_99',
      label: 'Ph.D. Vacancy Filled (50%–99%)',
      points: 5,
      tracks: [TRACKS.FACULTY],
    },
    PHD_VACANCY_BELOW_50: {
      code: 'PHD_VACANCY_BELOW_50',
      label: 'Ph.D. Vacancy Filled (< 50%)',
      points: 2,
      tracks: [TRACKS.FACULTY],
    },
  },

  E: {
    AWARD_STATE: {
      code: 'AWARD_STATE',
      label: 'State Award / Recognition',
      faculty: 100,
      scholar: 50,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    AWARD_NATIONAL: {
      code: 'AWARD_NATIONAL',
      label: 'National Award / Recognition',
      faculty: 150,
      scholar: 75,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    AWARD_INTERNATIONAL: {
      code: 'AWARD_INTERNATIONAL',
      label: 'International Award / Recognition',
      faculty: 200,
      scholar: 100,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    EDITORIAL_REVIEWER: {
      code: 'EDITORIAL_REVIEWER',
      label: 'Editorial / Reviewer (per journal per annual period)',
      faculty: 60,
      scholar: 30,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    INTL_COLLABORATION: {
      code: 'INTL_COLLABORATION',
      label: 'International Collaboration',
      faculty: 50,
      scholar: 25,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  F: {
    MOOC_NPTEL: {
      code: 'MOOC_NPTEL',
      label: 'MOOC / NPTEL Course Development (Faculty Only)',
      faculty: 80,
      scholar: null,
      tracks: [TRACKS.FACULTY],
    },
    RESEARCH_INFRA_20L: {
      code: 'RESEARCH_INFRA_20L',
      label: 'Research Infrastructure ≥ ₹20L (Faculty Only)',
      faculty: 100,
      scholar: null,
      tracks: [TRACKS.FACULTY],
    },
    EVENT_ORGANIZED: {
      code: 'EVENT_ORGANIZED',
      label: 'Event Organized (Seminar / Conference / Workshop)',
      faculty: 30,
      scholar: 15,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  G: {
    SCHOLAR_TRAVEL_GRANT: {
      code: 'SCHOLAR_TRAVEL_GRANT',
      label: 'Scholar Travel Grant',
      points: 30,
      tracks: [TRACKS.SCHOLAR],
    },
    NATL_PAPER_PRESENTATION: {
      code: 'NATL_PAPER_PRESENTATION',
      label: 'National Paper Presentation',
      points: 10,
      tracks: [TRACKS.SCHOLAR],
    },
    INTL_PAPER_PRESENTATION: {
      code: 'INTL_PAPER_PRESENTATION',
      label: 'International Paper Presentation',
      points: 20,
      tracks: [TRACKS.SCHOLAR],
    },
    ACTIVE_PARTICIPATION: {
      code: 'ACTIVE_PARTICIPATION',
      label: 'Active Participation (once per annual period)',
      points: 50,
      tracks: [TRACKS.SCHOLAR],
    },
    BEST_PAPER_AWARD: {
      code: 'BEST_PAPER_AWARD',
      label: 'Best Paper Award',
      points: 40,
      tracks: [TRACKS.SCHOLAR],
    },
    HIGH_IMPACT_PRESUBMISSION: {
      code: 'HIGH_IMPACT_PRESUBMISSION',
      label: 'High-Impact Pre-Submission (once; ≥2 Q1/Q2 + ≥2 presentations in 5 yrs)',
      points: 100,
      tracks: [TRACKS.SCHOLAR],
    },
  },
});

/**
 * Round a numeric value to 2 decimal places safely.
 */
export function roundToTwo(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Normalize track name to 'faculty' or 'scholar'.
 */
export function normalizeTrack(track) {
  return String(track || TRACKS.FACULTY).trim().toLowerCase() === TRACKS.SCHOLAR
    ? TRACKS.SCHOLAR
    : TRACKS.FACULTY;
}

/**
 * Return ordered category codes valid for the given track.
 * Faculty: ['A', 'B', 'C', 'D', 'E', 'F']
 * Scholar: ['A', 'B', 'C', 'E', 'F', 'G']
 */
export function getActiveCategoriesForTrack(track) {
  const normalized = normalizeTrack(track);
  return Object.keys(CATEGORIES).filter((code) =>
    CATEGORIES[code].tracks.includes(normalized)
  );
}

/**
 * Return subcategories available under a category for a specific track.
 */
export function getSubcategoriesForTrack(categoryCode, track) {
  const normalized = normalizeTrack(track);
  const group = SCORING_LOOKUP[categoryCode];
  if (!group) return [];
  return Object.values(group).filter((item) => item.tracks.includes(normalized));
}

/**
 * Annualized Funding Slab Calculator (Category B sanctioned projects).
 * Annualized funding = sanctionedAmount / durationYears
 * Slabs:
 *  - > ₹10L/yr (> 1,000,000)         -> MEGA_PROJECT  (PI: 200 | Co-PI: 100)
 *  - > ₹5L to ₹10L/yr (500k..1M]     -> MAJOR_PROJECT (PI: 100 | Co-PI: 50)
 *  - ₹1L to ₹5L/yr [100k..500k]      -> MINOR_PROJECT (PI: 50  | Co-PI: 25)
 *  - < ₹1L/yr (< 100,000)            -> MICRO_PROJECT (PI: 25  | Co-PI: 12)
 */
export function calculateAnnualizedFundingSlab(sanctionedAmount, durationYears, role = 'PI') {
  const amount = Number(sanctionedAmount);
  const years = Number(durationYears);
  const normalizedRole = String(role || 'PI').toUpperCase() === 'CO_PI' ? 'CO_PI' : 'PI';

  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(years) || years <= 0) {
    return {
      annualizedAmount: 0,
      slabCode: null,
      label: 'Enter positive sanctioned amount and duration',
      points: 0,
    };
  }

  const annualizedAmount = amount / years;
  let slabCode = 'MICRO_PROJECT';

  if (annualizedAmount > 1_000_000) {
    slabCode = 'MEGA_PROJECT';
  } else if (annualizedAmount > 500_000) {
    slabCode = 'MAJOR_PROJECT';
  } else if (annualizedAmount >= 100_000) {
    slabCode = 'MINOR_PROJECT';
  }

  const slab = SCORING_LOOKUP.B[slabCode];
  return {
    annualizedAmount: roundToTwo(annualizedAmount),
    slabCode,
    label: slab.label,
    points: slab[normalizedRole] ?? 0,
  };
}

/**
 * Consultancy Points Calculator (Category C).
 * Formula: FLOOR(amount_received / 5000) * 5
 */
export function calculateConsultancyPoints(amountReceived) {
  const amount = Number(amountReceived);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.floor(amount / 5000) * 5;
}

/**
 * Compute raw points for a single achievement entry based on category,
 * subcategory code, track, and entry parameters.
 */
export function calculateEntryPoints({
  category,
  subcategory,
  track = TRACKS.FACULTY,
  authorRole = 'P1',
  projectRole = 'PI',
  sanctionedAmount,
  durationYears,
  amountReceived,
}) {
  const normalizedTrack = normalizeTrack(track);
  const cat = String(category || '').toUpperCase();
  const sub = String(subcategory || '').toUpperCase();
  const spec = SCORING_LOOKUP[cat]?.[sub];

  if (!spec || !spec.tracks.includes(normalizedTrack)) {
    return 0;
  }

  switch (cat) {
    case 'A': {
      const roleKey = String(authorRole || 'P1').toUpperCase() === 'P2' ? 'P2' : 'P1';
      return spec[roleKey] ?? 0;
    }

    case 'B': {
      const roleKey = String(projectRole || 'PI').toUpperCase() === 'CO_PI' ? 'CO_PI' : 'PI';
      if (
        ['MEGA_PROJECT', 'MAJOR_PROJECT', 'MINOR_PROJECT', 'MICRO_PROJECT'].includes(sub) &&
        sanctionedAmount !== undefined &&
        durationYears !== undefined
      ) {
        return calculateAnnualizedFundingSlab(sanctionedAmount, durationYears, roleKey).points;
      }
      return spec[roleKey] ?? 0;
    }

    case 'C': {
      if (sub === 'CONSULTANCY') {
        return calculateConsultancyPoints(amountReceived);
      }
      return spec.points ?? 0;
    }

    case 'D':
    case 'G':
      return spec.points ?? 0;

    case 'E':
    case 'F':
      return spec[normalizedTrack] ?? 0;

    default:
      return 0;
  }
}

/**
 * Aggregate raw category sums from an array of achievement entries.
 * Each entry may provide `verified_points` / `claimed_points` or `points`,
 * or fall back to `calculateEntryPoints`.
 */
export function calculateCategoryTotals(entries = [], track = TRACKS.FACULTY, { useVerified = false } = {}) {
  const normalizedTrack = normalizeTrack(track);
  const totals = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0 };

  for (const entry of entries) {
    if (!entry || !entry.category) continue;
    const cat = String(entry.category).toUpperCase();
    if (!(cat in totals)) continue;

    // Enforce track exclusivity: D is Faculty-only, G is Scholar-only
    if (cat === 'D' && normalizedTrack !== TRACKS.FACULTY) continue;
    if (cat === 'G' && normalizedTrack !== TRACKS.SCHOLAR) continue;

    let pts;
    if (useVerified && entry.verified_points !== undefined && entry.verified_points !== null) {
      pts = Number(entry.verified_points);
    } else if (entry.claimed_points !== undefined && entry.claimed_points !== null) {
      pts = Number(entry.claimed_points);
    } else if (entry.points !== undefined && entry.points !== null) {
      pts = Number(entry.points);
    } else {
      pts = calculateEntryPoints({ ...entry, track: normalizedTrack });
    }

    if (Number.isFinite(pts) && pts > 0) {
      totals[cat] = roundToTwo(totals[cat] + pts);
    }
  }

  return totals;
}

/**
 * Calculate Research Performance Index (RPI):
 * RPI = (0.30 * A) + (0.25 * B) + (0.15 * C) + (0.10 * D*) + (0.10 * E) + (0.10 * F) + (0.10 * G*)
 * Rounded to 2 decimal places. No upper cap.
 */
export function calculateRPI(categoryTotals = {}, track = TRACKS.FACULTY) {
  const normalizedTrack = normalizeTrack(track);
  const raw = {
    A: Number(categoryTotals.A) || 0,
    B: Number(categoryTotals.B) || 0,
    C: Number(categoryTotals.C) || 0,
    D: normalizedTrack === TRACKS.FACULTY ? Number(categoryTotals.D) || 0 : 0,
    E: Number(categoryTotals.E) || 0,
    F: Number(categoryTotals.F) || 0,
    G: normalizedTrack === TRACKS.SCHOLAR ? Number(categoryTotals.G) || 0 : 0,
  };

  const weighted = {
    A: roundToTwo(raw.A * CATEGORY_WEIGHTS.A),
    B: roundToTwo(raw.B * CATEGORY_WEIGHTS.B),
    C: roundToTwo(raw.C * CATEGORY_WEIGHTS.C),
    D: roundToTwo(raw.D * CATEGORY_WEIGHTS.D),
    E: roundToTwo(raw.E * CATEGORY_WEIGHTS.E),
    F: roundToTwo(raw.F * CATEGORY_WEIGHTS.F),
    G: roundToTwo(raw.G * CATEGORY_WEIGHTS.G),
  };

  const unroundedTotal =
    raw.A * CATEGORY_WEIGHTS.A +
    raw.B * CATEGORY_WEIGHTS.B +
    raw.C * CATEGORY_WEIGHTS.C +
    raw.D * CATEGORY_WEIGHTS.D +
    raw.E * CATEGORY_WEIGHTS.E +
    raw.F * CATEGORY_WEIGHTS.F +
    raw.G * CATEGORY_WEIGHTS.G;

  return {
    track: normalizedTrack,
    categoryTotals: raw,
    weightedTotals: weighted,
    rpi: roundToTwo(unroundedTotal),
  };
}

/**
 * Convenience helper to compute full RPI breakdown directly from achievement entries.
 */
export function calculateRPIGrantBreakdown(entries = [], track = TRACKS.FACULTY, options = {}) {
  const categoryTotals = calculateCategoryTotals(entries, track, options);
  return calculateRPI(categoryTotals, track);
}
