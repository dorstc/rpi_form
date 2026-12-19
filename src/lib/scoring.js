/**
 * Santhome Research Awards 2025–2026 — Shared Scoring & Incentive Module
 * St. Thomas College (Autonomous), Thrissur
 *
 * - Categories A, B, C, E, F: Applicable to Faculty (D is Faculty-only)
 * - Categories A, B, C, E, F, G: Applicable to Research Scholars (G is Scholar-only)
 * - Journal Publications (Q1–Q4): Author-count & role-based RPI scoring + separate
 *   monetary incentive calculation with human-readable reasoning.
 */

export const TRACKS = Object.freeze({
  FACULTY: 'faculty',
  SCHOLAR: 'scholar',
});

export const ANNUAL_START_DATE = '2025-12-01';
export const ANNUAL_END_DATE = '2026-11-30';

export const APPLICATION_OPTIONS = Object.freeze({
  AWARD: 'award',
  AWARD_ANNUAL: 'award_annual',
  AWARD_LIFETIME: 'award_lifetime',
  AWARD_ANNUAL_LIFETIME: 'award_annual_lifetime',
  INCENTIVE_ONLY: 'incentive_only',
  INCENTIVE_AWARD_ANNUAL: 'incentive_award_annual',
  INCENTIVE_AWARD_LIFETIME: 'incentive_award_lifetime',
  INCENTIVE_AWARD_ANNUAL_LIFETIME: 'incentive_award_annual_lifetime',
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

export const JOURNAL_INCENTIVE_BASE = Object.freeze({
  Q1_JOURNAL: 10000,
  Q2_JOURNAL: 7500,
  Q3_JOURNAL: 5000,
  Q4_JOURNAL: 2000,
});

export const JOURNAL_SUBCATEGORIES = Object.freeze([
  'Q1_JOURNAL',
  'Q2_JOURNAL',
  'Q3_JOURNAL',
  'Q4_JOURNAL',
]);

export function isJournalSubcategory(subcategory) {
  return JOURNAL_SUBCATEGORIES.includes(String(subcategory || '').toUpperCase());
}

export const CATEGORIES = Object.freeze({
  A: {
    code: 'A',
    name: 'Publications',
    weight: CATEGORY_WEIGHTS.A,
    weightLabel: '30%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'Do not duplicate Scopus/WoS indexed entries across categories.',
  },
  B: {
    code: 'B',
    name: 'Research Projects & CSR Funding',
    weight: CATEGORY_WEIGHTS.B,
    weightLabel: '25%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'Do not claim proposal submission and sanctioned project for the same proposal in the same period.',
  },
  C: {
    code: 'C',
    name: 'Innovation & Knowledge Transfer',
    weight: CATEGORY_WEIGHTS.C,
    weightLabel: '15%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'Claim highest patent stage only (do not double-claim Filed and Granted for the same patent).',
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
      'Editorial/Reviewer service applies once per Scopus/WoS journal per annual assessment period.',
  },
  F: {
    code: 'F',
    name: 'Ecosystem Development & Mentorship',
    weight: CATEGORY_WEIGHTS.F,
    weightLabel: '10%',
    tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    overlapNote:
      'MOOC/NPTEL Course and Research Infrastructure (≥ ₹20 Lakhs) are applicable to Faculty only.',
  },
  G: {
    code: 'G',
    name: 'Scholar-Specific Achievements',
    weight: CATEGORY_WEIGHTS.G,
    weightLabel: '10%',
    tracks: [TRACKS.SCHOLAR],
    overlapNote:
      'Applicable to Research Scholar track only. Active Participation is once per annual period; High-Impact Pre-Submission is once.',
  },
});

export const SCORING_LOOKUP = Object.freeze({
  A: {
    Q1_JOURNAL: {
      code: 'Q1_JOURNAL',
      label: 'Q1 Journal Publication',
      P1: 100,
      P2: 50,
      incentive: JOURNAL_INCENTIVE_BASE.Q1_JOURNAL,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    Q2_JOURNAL: {
      code: 'Q2_JOURNAL',
      label: 'Q2 Journal Publication',
      P1: 70,
      P2: 35,
      incentive: JOURNAL_INCENTIVE_BASE.Q2_JOURNAL,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    Q3_JOURNAL: {
      code: 'Q3_JOURNAL',
      label: 'Q3 Journal Publication',
      P1: 50,
      P2: 25,
      incentive: JOURNAL_INCENTIVE_BASE.Q3_JOURNAL,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    Q4_JOURNAL: {
      code: 'Q4_JOURNAL',
      label: 'Q4 Journal Publication',
      P1: 20,
      P2: 10,
      incentive: JOURNAL_INCENTIVE_BASE.Q4_JOURNAL,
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
      label: 'Mega Project Secured (Above ₹10 lakh/year)',
      PI: 200,
      CO_PI: 100,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    MAJOR_PROJECT: {
      code: 'MAJOR_PROJECT',
      label: 'Major Project Secured (Above ₹5 lakh and up to ₹10 lakh/year)',
      PI: 100,
      CO_PI: 50,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    MINOR_PROJECT: {
      code: 'MINOR_PROJECT',
      label: 'Minor Project Secured (₹1 lakh to ₹5 lakh/year inclusive)',
      PI: 50,
      CO_PI: 25,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    MICRO_PROJECT: {
      code: 'MICRO_PROJECT',
      label: 'Micro Project Secured (Below ₹1 lakh/year)',
      PI: 25,
      CO_PI: 12,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    EXT_TRAVEL_GRANT_FAC: {
      code: 'EXT_TRAVEL_GRANT_FAC',
      label: 'External Travel/Exchange Grant Secured (Faculty Only)',
      PI: 40,
      CO_PI: null,
      tracks: [TRACKS.FACULTY],
    },
    PROJECT_SUBMISSION: {
      code: 'PROJECT_SUBMISSION',
      label: 'Project Submission',
      PI: 10,
      CO_PI: 5,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  C: {
    GRANTED_PATENT: {
      code: 'GRANTED_PATENT',
      label: 'Granted Patent',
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
      label: 'Consultancy Revenue',
      unitAmount: 5000,
      unitPoints: 5,
      isFormula: true,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    TECH_TRANSFER: {
      code: 'TECH_TRANSFER',
      label: 'Technology Transfer / Product Commercialization',
      points: 150,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  D: {
    PHD_AWARDED: {
      code: 'PHD_AWARDED',
      label: 'PhDs Awarded (during the period)',
      points: 150,
      supportsQuantity: true,
      tracks: [TRACKS.FACULTY],
    },
    PHD_VACANCY_100: {
      code: 'PHD_VACANCY_100',
      label: 'Ph.D. Guide Vacancies Filled (100%)',
      points: 10,
      isVacancySlab: true,
      tracks: [TRACKS.FACULTY],
    },
    PHD_VACANCY_50_TO_99: {
      code: 'PHD_VACANCY_50_TO_99',
      label: 'Ph.D. Guide Vacancies Filled (50%–99%)',
      points: 5,
      isVacancySlab: true,
      tracks: [TRACKS.FACULTY],
    },
    PHD_VACANCY_BELOW_50: {
      code: 'PHD_VACANCY_BELOW_50',
      label: 'Ph.D. Guide Vacancies Filled (< 50%)',
      points: 2,
      isVacancySlab: true,
      tracks: [TRACKS.FACULTY],
    },
  },

  E: {
    AWARD_STATE: {
      code: 'AWARD_STATE',
      label: 'State-Level Award / Recognition',
      faculty: 100,
      scholar: 50,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    AWARD_NATIONAL: {
      code: 'AWARD_NATIONAL',
      label: 'National-Level Award / Recognition',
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
      label: 'Editorial and Reviewer Service (Scopus/WoS journal)',
      faculty: 60,
      scholar: 30,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
    INTL_COLLABORATION: {
      code: 'INTL_COLLABORATION',
      label: 'Formal International Collaboration',
      faculty: 50,
      scholar: 20,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  F: {
    MOOC_NPTEL: {
      code: 'MOOC_NPTEL',
      label: 'Research-focused MOOC/NPTEL Course (Faculty Only)',
      faculty: 80,
      scholar: null,
      tracks: [TRACKS.FACULTY],
    },
    RESEARCH_INFRA_20L: {
      code: 'RESEARCH_INFRA_20L',
      label: 'Research Infrastructure Setup ≥ ₹20 Lakhs (Faculty Only)',
      faculty: 100,
      scholar: null,
      tracks: [TRACKS.FACULTY],
    },
    EVENT_ORGANIZED: {
      code: 'EVENT_ORGANIZED',
      label: 'Research Event Organized as Coordinator / Convener',
      faculty: 30,
      scholar: 15,
      tracks: [TRACKS.FACULTY, TRACKS.SCHOLAR],
    },
  },

  G: {
    SCHOLAR_TRAVEL_GRANT: {
      code: 'SCHOLAR_TRAVEL_GRANT',
      label: 'External Travel Grant / Other Funds Secured',
      points: 30,
      tracks: [TRACKS.SCHOLAR],
    },
    NATL_PAPER_PRESENTATION: {
      code: 'NATL_PAPER_PRESENTATION',
      label: 'Paper Presentation in National Event',
      points: 10,
      tracks: [TRACKS.SCHOLAR],
    },
    INTL_PAPER_PRESENTATION: {
      code: 'INTL_PAPER_PRESENTATION',
      label: 'Paper Presentation in International Event',
      points: 20,
      tracks: [TRACKS.SCHOLAR],
    },
    ACTIVE_PARTICIPATION: {
      code: 'ACTIVE_PARTICIPATION',
      label: 'Active Participation in Research Events of Dept / R&D Cell (once/yr)',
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
      label: 'High-Impact PhD Pre-Submission within 5 yrs (≥2 Q1/Q2 + ≥2 presentations, once)',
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

export function isDateInAnnualWindow(
  dateStr,
  start = ANNUAL_START_DATE,
  end = ANNUAL_END_DATE
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return false;
  return dateStr >= start && dateStr <= end;
}

export function parseApplicationPurpose(
  applicationOption = APPLICATION_OPTIONS.AWARD,
  track = TRACKS.FACULTY
) {
  const opt = String(applicationOption || APPLICATION_OPTIONS.AWARD)
    .trim()
    .toLowerCase();
  const isScholar = normalizeTrack(track) === TRACKS.SCHOLAR;

  if (opt === APPLICATION_OPTIONS.INCENTIVE_ONLY) {
    return { incentive: true, incentiveOnly: true, annual: false, lifetime: false };
  }
  if (isScholar) {
    return { incentive: false, incentiveOnly: false, annual: true, lifetime: false };
  }

  if (opt === APPLICATION_OPTIONS.AWARD_LIFETIME) {
    return { incentive: false, incentiveOnly: false, annual: false, lifetime: true };
  }
  if (opt === APPLICATION_OPTIONS.AWARD_ANNUAL_LIFETIME) {
    return { incentive: false, incentiveOnly: false, annual: true, lifetime: true };
  }
  if (opt === APPLICATION_OPTIONS.INCENTIVE_AWARD_ANNUAL) {
    return { incentive: true, incentiveOnly: false, annual: true, lifetime: false };
  }
  if (opt === APPLICATION_OPTIONS.INCENTIVE_AWARD_LIFETIME) {
    return { incentive: true, incentiveOnly: false, annual: false, lifetime: true };
  }
  if (opt === APPLICATION_OPTIONS.INCENTIVE_AWARD_ANNUAL_LIFETIME) {
    return { incentive: true, incentiveOnly: false, annual: true, lifetime: true };
  }
  return { incentive: false, incentiveOnly: false, annual: true, lifetime: false };
}

export function encodeFacultyPurpose({ incentive, incentiveOnly, annual, lifetime }) {
  const inc = Boolean(incentive || incentiveOnly);
  const ann = Boolean(annual);
  const life = Boolean(lifetime);

  if (inc && ann && life) return APPLICATION_OPTIONS.INCENTIVE_AWARD_ANNUAL_LIFETIME;
  if (inc && ann) return APPLICATION_OPTIONS.INCENTIVE_AWARD_ANNUAL;
  if (inc && life) return APPLICATION_OPTIONS.INCENTIVE_AWARD_LIFETIME;
  if (inc) return APPLICATION_OPTIONS.INCENTIVE_ONLY;
  if (ann && life) return APPLICATION_OPTIONS.AWARD_ANNUAL_LIFETIME;
  if (life) return APPLICATION_OPTIONS.AWARD_LIFETIME;
  return APPLICATION_OPTIONS.AWARD;
}

export function allowsAnyDate(
  applicationOption = APPLICATION_OPTIONS.AWARD,
  track = TRACKS.FACULTY
) {
  return parseApplicationPurpose(applicationOption, track).lifetime;
}

export function formatApplicationOptionLabel(
  applicationOption = APPLICATION_OPTIONS.AWARD,
  track = TRACKS.FACULTY
) {
  const purpose = parseApplicationPurpose(applicationOption, track);
  if (normalizeTrack(track) === TRACKS.SCHOLAR) {
    return purpose.incentiveOnly
      ? 'Paper Publications Incentive Only'
      : 'Best Research Scholar Award';
  }
  if (purpose.incentiveOnly) {
    return 'Paper Publications Incentive Only';
  }
  const parts = [];
  if (purpose.incentive) parts.push('Paper Publications Incentive');
  if (purpose.annual) parts.push('Best Researcher Award (Annual)');
  if (purpose.lifetime) parts.push('Best Researcher Award (Lifetime)');
  return parts.length > 0 ? parts.join(' + ') : 'Best Researcher Award (Annual)';
}

/**
 * Filter achievement entries to those eligible for the Annual assessment period
 * (2025-12-01 to 2026-11-30). For multi-PhD entries (metadata.phd_scholars),
 * proportionally scales points by the count of defences inside the period.
 */
export function filterEntriesForAnnualPeriod(
  entries = [],
  start = ANNUAL_START_DATE,
  end = ANNUAL_END_DATE
) {
  const result = [];
  for (const entry of entries) {
    if (!entry) continue;
    if (
      String(entry.subcategory || '').toUpperCase() === 'PHD_AWARDED' &&
      Array.isArray(entry.metadata?.phd_scholars) &&
      entry.metadata.phd_scholars.length > 0
    ) {
      const total = entry.metadata.phd_scholars.length;
      const inWindow = entry.metadata.phd_scholars.filter((s) =>
        isDateInAnnualWindow(s?.defence_date, start, end)
      );
      if (inWindow.length === 0) continue;
      if (inWindow.length === total) {
        result.push(entry);
      } else {
        const ratio = inWindow.length / total;
        const scaledClaimed =
          entry.claimed_points !== undefined && entry.claimed_points !== null
            ? roundToTwo(Number(entry.claimed_points) * ratio)
            : roundToTwo(inWindow.length * 150);
        const scaledVerified =
          entry.verified_points !== undefined && entry.verified_points !== null
            ? roundToTwo(Number(entry.verified_points) * ratio)
            : entry.verified_points;
        result.push({
          ...entry,
          claimed_points: scaledClaimed,
          verified_points: scaledVerified,
        });
      }
      continue;
    }

    if (isDateInAnnualWindow(entry.event_date, start, end)) {
      result.push(entry);
    }
  }
  return result;
}

/**
 * Return ordered category codes valid for the given track (and optional applicationOption).
 * - If applicationOption === 'incentive_only': ['A']
 * - Faculty: ['A', 'B', 'C', 'D', 'E', 'F']
 * - Scholar: ['A', 'B', 'C', 'E', 'F', 'G']
 */
export function getActiveCategoriesForTrack(track, applicationOption = APPLICATION_OPTIONS.AWARD) {
  const purpose = parseApplicationPurpose(applicationOption, track);
  if (purpose.incentiveOnly) {
    return ['A'];
  }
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
 * Calculate PhD Guide Vacancy Fill Slab (Category D).
 */
export function calculatePhdVacancySlab(totalVacancies, filledVacancies) {
  const total = parseInt(totalVacancies, 10);
  const filled = parseInt(filledVacancies, 10);

  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(filled) || filled < 0) {
    return {
      totalVacancies: 0,
      filledVacancies: 0,
      fillPercent: 0,
      slabCode: null,
      label: 'Enter valid total and filled vacancy counts',
      points: 0,
    };
  }

  const cappedFilled = Math.min(filled, total);
  const fillPercent = roundToTwo((cappedFilled / total) * 100);
  let slabCode = 'PHD_VACANCY_BELOW_50';
  if (fillPercent >= 100) {
    slabCode = 'PHD_VACANCY_100';
  } else if (fillPercent >= 50) {
    slabCode = 'PHD_VACANCY_50_TO_99';
  }

  const spec = SCORING_LOOKUP.D[slabCode];
  return {
    totalVacancies: total,
    filledVacancies: cappedFilled,
    fillPercent,
    slabCode,
    label: spec.label,
    points: spec.points,
  };
}

/**
 * Calculate BOTH the Research Award score and Monetary Incentive (with reasoning)
 * for Q1–Q4 Journal Publications.
 */
export function calculateJournalAssessment({
  subcategory,
  totalAuthors = 1,
  isFirstAuthor = false,
  isCorrespondingAuthor = false,
  isCoAuthor = false,
  firstAndCorrespondingSame = false,
}) {
  const code = String(subcategory || '').toUpperCase();
  const spec = SCORING_LOOKUP.A[code];
  const basePoints = spec?.P1 || 0;
  const baseIncentive = JOURNAL_INCENTIVE_BASE[code] || 0;

  if (!isJournalSubcategory(code) || !spec) {
    return {
      isJournal: false,
      basePoints: 0,
      awardPoints: 0,
      awardSharePercent: 0,
      awardReason: 'Not a Q1–Q4 journal entry.',
      baseIncentive: 0,
      incentiveAmount: 0,
      incentiveSharePercent: 0,
      incentiveReason: 'Monetary incentive applies to Q1–Q4 journal publications only.',
    };
  }

  const n = Math.max(1, parseInt(totalAuthors, 10) || 1);
  const hasLeadRole = Boolean(isFirstAuthor || isCorrespondingAuthor);
  const coAuthorOnly = !hasLeadRole && Boolean(isCoAuthor);

  if (!hasLeadRole && !coAuthorOnly) {
    return {
      isJournal: true,
      basePoints,
      awardPoints: 0,
      awardSharePercent: 0,
      awardReason: 'Select First author, Corresponding author, or Co-author.',
      baseIncentive,
      incentiveAmount: 0,
      incentiveSharePercent: 0,
      incentiveReason: 'Select author role to calculate monetary incentive.',
    };
  }

  let awardSharePercent = 0;
  let awardPoints = 0;
  let awardReason = '';

  if (n === 1) {
    awardSharePercent = 100;
    awardPoints = basePoints;
    awardReason = `Sole author (1 author): 100% of ${basePoints} pts = ${awardPoints} pts`;
  } else if (hasLeadRole) {
    const rolesText = [
      isFirstAuthor ? 'First Author' : null,
      isCorrespondingAuthor ? 'Corresponding Author' : null,
    ]
      .filter(Boolean)
      .join(' & ');
    awardSharePercent = 100;
    awardPoints = basePoints;
    awardReason = `${rolesText} (${n} authors): 100% of ${basePoints} pts = ${awardPoints} pts`;
  } else {
    awardSharePercent = 50;
    awardPoints = roundToTwo(basePoints * 0.5);
    awardReason = `Co-author (${n} authors): 50% of ${basePoints} pts = ${awardPoints} pts`;
  }

  let incentiveSharePercent = 0;
  let incentiveAmount = 0;
  let incentiveReason = '';
  const fmtBase = `₹${baseIncentive.toLocaleString('en-IN')}`;

  if (n === 1) {
    incentiveSharePercent = 100;
    incentiveAmount = baseIncentive;
    incentiveReason = `Sole author (1 author): 100% of ${fmtBase} = ₹${incentiveAmount.toLocaleString('en-IN')}`;
  } else if (n === 2) {
    if (isFirstAuthor && isCorrespondingAuthor) {
      incentiveSharePercent = 70;
      incentiveAmount = roundToTwo(baseIncentive * 0.7);
      incentiveReason = `2 authors (same First & Corresponding author): 70% of ${fmtBase} = ₹${incentiveAmount.toLocaleString('en-IN')}`;
    } else if (coAuthorOnly) {
      incentiveSharePercent = 30;
      incentiveAmount = roundToTwo(baseIncentive * 0.3);
      incentiveReason = `2 authors (second co-author; First & Corresponding is same person): 30% of ${fmtBase} = ₹${incentiveAmount.toLocaleString('en-IN')}`;
    } else {
      incentiveSharePercent = 50;
      incentiveAmount = roundToTwo(baseIncentive * 0.5);
      const roleLabel = isFirstAuthor ? 'First Author' : 'Corresponding Author';
      incentiveReason = `2 authors (${roleLabel}, separate First & Corresponding): 50% of ${fmtBase} = ₹${incentiveAmount.toLocaleString('en-IN')}`;
    }
  } else {
    if (isFirstAuthor && isCorrespondingAuthor) {
      incentiveSharePercent = 70;
      incentiveAmount = roundToTwo(baseIncentive * 0.7);
      incentiveReason = `${n} authors (same First & Corresponding author): full 70% lead share of ${fmtBase} = ₹${incentiveAmount.toLocaleString('en-IN')}`;
    } else if (hasLeadRole) {
      incentiveSharePercent = 35;
      incentiveAmount = roundToTwo(baseIncentive * 0.35);
      const roleLabel = isFirstAuthor ? 'First Author' : 'Corresponding Author';
      incentiveReason = `${n} authors (${roleLabel}, 70% shared equally between First & Corresponding): 35% of ${fmtBase} = ₹${incentiveAmount.toLocaleString('en-IN')}`;
    } else {
      const coAuthorPoolCount = firstAndCorrespondingSame
        ? Math.max(1, n - 1)
        : Math.max(1, n - 2);
      incentiveSharePercent = roundToTwo(30 / coAuthorPoolCount);
      incentiveAmount = roundToTwo((baseIncentive * 0.3) / coAuthorPoolCount);
      incentiveReason = `${n} authors (Co-author, 30% divided among ${coAuthorPoolCount} co-author${
        coAuthorPoolCount === 1 ? '' : 's'
      }): ${incentiveSharePercent}% of ${fmtBase} = ₹${incentiveAmount.toLocaleString('en-IN')}`;
    }
  }

  return {
    isJournal: true,
    basePoints,
    awardPoints,
    awardSharePercent,
    awardReason,
    baseIncentive,
    incentiveAmount,
    incentiveSharePercent,
    incentiveReason,
  };
}

export function getEntryJournalParams(entry) {
  const meta = entry?.metadata || {};
  const hasExplicit =
    meta.total_authors !== undefined ||
    meta.is_first_author !== undefined ||
    meta.is_corresponding_author !== undefined ||
    meta.is_co_author !== undefined;

  if (hasExplicit) {
    return {
      subcategory: entry.subcategory,
      totalAuthors: Number(meta.total_authors) || 1,
      isFirstAuthor: Boolean(meta.is_first_author),
      isCorrespondingAuthor: Boolean(meta.is_corresponding_author),
      isCoAuthor: Boolean(meta.is_co_author),
      firstAndCorrespondingSame: Boolean(meta.first_and_corresponding_same),
    };
  }

  const isP2 = String(entry?.author_role || '').toUpperCase() === 'P2';
  return {
    subcategory: entry?.subcategory,
    totalAuthors: isP2 ? 2 : 1,
    isFirstAuthor: !isP2,
    isCorrespondingAuthor: false,
    isCoAuthor: isP2,
    firstAndCorrespondingSame: isP2,
  };
}

export function getEntryAssessment(entry) {
  if (!entry) {
    return {
      awardReason: '',
      incentiveAmount: 0,
      incentiveReason: '',
      isJournal: false,
    };
  }

  const cat = String(entry.category || '').toUpperCase();
  const sub = String(entry.subcategory || '').toUpperCase();

  if (cat === 'A' && isJournalSubcategory(sub)) {
    return calculateJournalAssessment(getEntryJournalParams(entry));
  }

  const spec = SCORING_LOOKUP[cat]?.[sub];
  return {
    isJournal: false,
    awardPoints: Number(entry.claimed_points) || 0,
    awardReason: spec
      ? `${spec.label} (${entry.author_role || entry.project_role || 'Standard rule'})`
      : sub,
    baseIncentive: 0,
    incentiveAmount: 0,
    incentiveReason: '',
  };
}

export function calculateApplicationIncentives(
  entries = [],
  { annualOnly = false, start = ANNUAL_START_DATE, end = ANNUAL_END_DATE } = {}
) {
  const items = [];
  let claimedTotal = 0;
  let verifiedTotal = 0;

  for (const entry of entries) {
    if (
      String(entry?.category || '').toUpperCase() !== 'A' ||
      !isJournalSubcategory(entry?.subcategory)
    ) {
      continue;
    }
    if (annualOnly && !isDateInAnnualWindow(entry.event_date, start, end)) {
      continue;
    }

    const assessment = calculateJournalAssessment(getEntryJournalParams(entry));
    const claimedAmount = assessment.incentiveAmount;
    claimedTotal = roundToTwo(claimedTotal + claimedAmount);

    let verifiedAmount = 0;
    let verifiedReason = 'Pending reviewer decision';

    if (entry.review_status === 'rejected') {
      verifiedAmount = 0;
      verifiedReason = entry.review_reason
        ? `Rejected (₹0): ${entry.review_reason}`
        : 'Rejected / Duplicate (₹0)';
    } else if (
      entry.review_status === 'verified' ||
      entry.review_status === 'adjusted'
    ) {
      const override = entry.metadata?.verified_incentive;
      verifiedAmount =
        override !== undefined && override !== null
          ? roundToTwo(override)
          : claimedAmount;
      verifiedReason = assessment.incentiveReason;
    }

    verifiedTotal = roundToTwo(verifiedTotal + verifiedAmount);

    items.push({
      id: entry.id,
      title: entry.title,
      subcategory: entry.subcategory,
      review_status: entry.review_status,
      totalAuthors: getEntryJournalParams(entry).totalAuthors,
      baseIncentive: assessment.baseIncentive,
      sharePercent: assessment.incentiveSharePercent,
      claimedAmount,
      verifiedAmount,
      claimedReason: assessment.incentiveReason,
      verifiedReason,
      awardPointsClaimed: Number(entry.claimed_points) || assessment.awardPoints,
      awardPointsVerified:
        entry.verified_points !== null && entry.verified_points !== undefined
          ? Number(entry.verified_points)
          : null,
      awardReason: assessment.awardReason,
    });
  }

  return {
    items,
    claimedTotal,
    verifiedTotal,
  };
}

export function calculateAnnualizedFundingSlab(
  sanctionedAmount,
  durationYears,
  role = 'PI'
) {
  const amount = Number(sanctionedAmount);
  const years = Number(durationYears);
  const normalizedRole =
    String(role || 'PI').toUpperCase() === 'CO_PI' ? 'CO_PI' : 'PI';

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !Number.isFinite(years) ||
    years <= 0
  ) {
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

export function calculateConsultancyPoints(amountReceived) {
  const amount = Number(amountReceived);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.floor(amount / 5000) * 5;
}

export function calculateEntryPoints({
  category,
  subcategory,
  track = TRACKS.FACULTY,
  authorRole = 'P1',
  totalAuthors,
  isFirstAuthor,
  isCorrespondingAuthor,
  isCoAuthor,
  projectRole = 'PI',
  sanctionedAmount,
  durationYears,
  amountReceived,
  quantity = 1,
  totalVacancies,
  filledVacancies,
}) {
  const normalizedTrack = normalizeTrack(track);
  const cat = String(category || '').toUpperCase();
  const sub = String(subcategory || '').toUpperCase();
  const spec = SCORING_LOOKUP[cat]?.[sub];

  if (!spec || !spec.tracks.includes(normalizedTrack)) {
    return 0;
  }

  const qty = Math.max(1, parseInt(quantity, 10) || 1);

  switch (cat) {
    case 'A': {
      if (
        isJournalSubcategory(sub) &&
        (totalAuthors !== undefined ||
          isFirstAuthor !== undefined ||
          isCorrespondingAuthor !== undefined ||
          isCoAuthor !== undefined)
      ) {
        return calculateJournalAssessment({
          subcategory: sub,
          totalAuthors: totalAuthors || 1,
          isFirstAuthor: Boolean(isFirstAuthor),
          isCorrespondingAuthor: Boolean(isCorrespondingAuthor),
          isCoAuthor: Boolean(isCoAuthor),
        }).awardPoints;
      }
      const roleKey = String(authorRole || 'P1').toUpperCase() === 'P2' ? 'P2' : 'P1';
      return spec[roleKey] ?? 0;
    }

    case 'B': {
      const roleKey =
        String(projectRole || 'PI').toUpperCase() === 'CO_PI' ? 'CO_PI' : 'PI';
      if (
        ['MEGA_PROJECT', 'MAJOR_PROJECT', 'MINOR_PROJECT', 'MICRO_PROJECT'].includes(
          sub
        ) &&
        sanctionedAmount !== undefined &&
        durationYears !== undefined
      ) {
        return calculateAnnualizedFundingSlab(sanctionedAmount, durationYears, roleKey)
          .points;
      }
      return spec[roleKey] ?? 0;
    }

    case 'C': {
      if (sub === 'CONSULTANCY') {
        return calculateConsultancyPoints(amountReceived);
      }
      if (spec.supportsQuantity) {
        return (spec.points ?? 0) * qty;
      }
      return spec.points ?? 0;
    }

    case 'D': {
      if (sub === 'PHD_AWARDED') {
        return (spec.points ?? 0) * qty;
      }
      if (
        spec.isVacancySlab &&
        totalVacancies !== undefined &&
        filledVacancies !== undefined
      ) {
        return calculatePhdVacancySlab(totalVacancies, filledVacancies).points;
      }
      return spec.points ?? 0;
    }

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
 * Faculty: A, B, C, D, E, F
 * Scholar: A, B, C, E, F, G
 */
export function calculateCategoryTotals(
  entries = [],
  track = TRACKS.FACULTY,
  { useVerified = false } = {}
) {
  const normalizedTrack = normalizeTrack(track);
  const totals = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0 };

  for (const entry of entries) {
    if (!entry || !entry.category) continue;
    const cat = String(entry.category).toUpperCase();
    if (!(cat in totals)) continue;

    if (cat === 'D' && normalizedTrack !== TRACKS.FACULTY) continue;
    if (cat === 'G' && normalizedTrack !== TRACKS.SCHOLAR) continue;

    let pts;
    if (
      useVerified &&
      entry.verified_points !== undefined &&
      entry.verified_points !== null
    ) {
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
 * Faculty: (0.30 * A) + (0.25 * B) + (0.15 * C) + (0.10 * D) + (0.10 * E) + (0.10 * F)
 * Scholar: (0.30 * A) + (0.25 * B) + (0.15 * C) + (0.10 * E) + (0.10 * F) + (0.10 * G)
 * Rounded to 2 decimal places.
 */
export function calculateRPI(categoryTotals = {}, track = TRACKS.FACULTY) {
  const normalizedTrack = normalizeTrack(track);
  const isFaculty = normalizedTrack === TRACKS.FACULTY;

  const raw = {
    A: Number(categoryTotals.A) || 0,
    B: Number(categoryTotals.B) || 0,
    C: Number(categoryTotals.C) || 0,
    D: isFaculty ? Number(categoryTotals.D) || 0 : 0,
    E: Number(categoryTotals.E) || 0,
    F: Number(categoryTotals.F) || 0,
    G: !isFaculty ? Number(categoryTotals.G) || 0 : 0,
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

export function calculateRPIGrantBreakdown(
  entries = [],
  track = TRACKS.FACULTY,
  options = {}
) {
  const categoryTotals = calculateCategoryTotals(entries, track, options);
  return calculateRPI(categoryTotals, track);
}
