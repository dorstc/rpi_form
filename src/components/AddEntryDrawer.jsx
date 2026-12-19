import { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  FileUp,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { uploadEvidenceFile } from '../lib/driveUpload';
import {
  CATEGORIES,
  SCORING_LOOKUP,
  allowsAnyDate,
  calculateAnnualizedFundingSlab,
  calculateConsultancyPoints,
  calculateEntryPoints,
  calculateJournalAssessment,
  calculatePhdVacancySlab,
  isJournalSubcategory,
} from '../lib/scoring';
import { isDriveUploadConfigured } from '../lib/supabase';

const PROJECT_SLAB_CODES = [
  'MEGA_PROJECT',
  'MAJOR_PROJECT',
  'MINOR_PROJECT',
  'MICRO_PROJECT',
];

const QUANTITY_SUBCATEGORIES = ['PHD_AWARDED'];

const VACANCY_SUBCATEGORIES = [
  'PHD_VACANCY_100',
  'PHD_VACANCY_50_TO_99',
  'PHD_VACANCY_BELOW_50',
];

const COLLABORATION_TYPES = [
  'Formal Faculty',
  'Scientist Exchange',
  'Visiting Scientist',
  'Writer-in-Residence',
  'Collaboration in Publications',
  'Other',
];

const ASSESSMENT_MIN_DATE = '2025-12-01';
const ASSESSMENT_MAX_DATE = '2026-11-30';

function isValidAssessmentDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  return value >= ASSESSMENT_MIN_DATE && value <= ASSESSMENT_MAX_DATE;
}

function isValidHttpUrl(value) {
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function createEmptyPhdScholar() {
  return {
    scholar_name: '',
    defence_date: '',
    files: [],
    links: [],
    newLinkUrl: '',
    newLinkLabel: '',
    exat_url: '',
  };
}

export default function AddEntryDrawer({
  isOpen,
  onClose,
  onSave,
  onAutoSave,
  category,
  subcategory,
  track,
  application,
  settings,
  initialEntry = null,
  existingEntries = [],
}) {
  const isJournalPaper = category === 'A' && isJournalSubcategory(subcategory);
  const isBook =
    category === 'A' && ['INTL_BOOK', 'NATL_BOOK'].includes(subcategory);
  const isBookChapter =
    category === 'A' && ['INTL_CHAPTER', 'NATL_CHAPTER'].includes(subcategory);
  const isBookOrChapter = isBook || isBookChapter;
  const isProjectSlab =
    category === 'B' && PROJECT_SLAB_CODES.includes(subcategory);
  const isProjectSubmission =
    category === 'B' && subcategory === 'PROJECT_SUBMISSION';
  const isGrantedPatent = category === 'C' && subcategory === 'GRANTED_PATENT';
  const isFiledPatent = category === 'C' && subcategory === 'FILED_PATENT';
  const isPatent = isGrantedPatent || isFiledPatent;
  const isConsultancy = category === 'C' && subcategory === 'CONSULTANCY';
  const isTechTransfer = category === 'C' && subcategory === 'TECH_TRANSFER';
  const isQuantityBased = QUANTITY_SUBCATEGORIES.includes(subcategory);
  const isPhdAwarded = category === 'D' && subcategory === 'PHD_AWARDED';
  const isVacancyEntry =
    category === 'D' && VACANCY_SUBCATEGORIES.includes(subcategory);
  const isCategoryEAward =
    category === 'E' &&
    ['AWARD_STATE', 'AWARD_NATIONAL', 'AWARD_INTERNATIONAL'].includes(
      subcategory
    );
  const isEditorialReviewer =
    category === 'E' && subcategory === 'EDITORIAL_REVIEWER';
  const isIntlCollaboration =
    category === 'E' && subcategory === 'INTL_COLLABORATION';
  const isMoocNptel = category === 'F' && subcategory === 'MOOC_NPTEL';
  const isResearchInfra =
    category === 'F' && subcategory === 'RESEARCH_INFRA_20L';
  const isEventOrganized =
    category === 'F' && subcategory === 'EVENT_ORGANIZED';
  const isScholarTravelGrant =
    category === 'G' && subcategory === 'SCHOLAR_TRAVEL_GRANT';
  const isPaperPresentation =
    category === 'G' &&
    ['NATL_PAPER_PRESENTATION', 'INTL_PAPER_PRESENTATION'].includes(
      subcategory
    );
  const isActiveParticipation =
    category === 'G' && subcategory === 'ACTIVE_PARTICIPATION';
  const isBestPaperAward =
    category === 'G' && subcategory === 'BEST_PAPER_AWARD';
  const isHighImpactPreSub =
    category === 'G' && subcategory === 'HIGH_IMPACT_PRESUBMISSION';

  const allowAnyDate = allowsAnyDate(application?.application_option, track);
  const minDate = ASSESSMENT_MIN_DATE;
  const maxDate = ASSESSMENT_MAX_DATE;
  const isPermittedDate = (val) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(val || ''))) return false;
    return allowAnyDate ? true : isValidAssessmentDate(val);
  };

  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [authorRole, setAuthorRole] = useState('P1');

  // Journal author checkboxes & count
  const [totalAuthors, setTotalAuthors] = useState('');
  const [isFirstAuthor, setIsFirstAuthor] = useState(false);
  const [isCorrespondingAuthor, setIsCorrespondingAuthor] = useState(false);
  const [isCoAuthor, setIsCoAuthor] = useState(false);
  const [firstAndCorrespondingSame, setFirstAndCorrespondingSame] = useState(false);

  const [projectRole, setProjectRole] = useState('PI');
  const [sanctionedAmount, setSanctionedAmount] = useState('');
  const [durationYears, setDurationYears] = useState('1');
  const [amountReceived, setAmountReceived] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [phdScholars, setPhdScholars] = useState([createEmptyPhdScholar()]);
  const [uploadingScholarIdx, setUploadingScholarIdx] = useState(null);
  const [totalVacancies, setTotalVacancies] = useState('');
  const [filledVacancies, setFilledVacancies] = useState('');
  const [detailNote, setDetailNote] = useState('');
  const [publisher, setPublisher] = useState('');
  const [isbnNo, setIsbnNo] = useState('');
  const [chapterTitle, setChapterTitle] = useState('');
  const [pageNo, setPageNo] = useState('');
  const [clientName, setClientName] = useState('');
  const [awardedBy, setAwardedBy] = useState('');
  const [editorialRole, setEditorialRole] = useState('');
  const [collaborationType, setCollaborationType] = useState('');
  const [platformHoisted, setPlatformHoisted] = useState('');
  const [fundedBy, setFundedBy] = useState('');
  const [infraAmount, setInfraAmount] = useState('');
  const [eventType, setEventType] = useState('');
  const [eventRole, setEventRole] = useState('');
  const [grantPurpose, setGrantPurpose] = useState('');
  const [organizedBy, setOrganizedBy] = useState('');
  const [submittedAgency, setSubmittedAgency] = useState('');
  const [q1Q2Count, setQ1Q2Count] = useState('2');
  const [presentationsCount, setPresentationsCount] = useState('2');
  const [exatUrl, setExatUrl] = useState('');
  const [files, setFiles] = useState([]);
  const [links, setLinks] = useState([]);
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [autoSavedNotice, setAutoSavedNotice] = useState(false);
  const [draftEntryId, setDraftEntryId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setNewLinkUrl('');
    setNewLinkLabel('');
    setUploadStatusText('');
    setAutoSavedNotice(false);
    setDraftEntryId(
      initialEntry?.id ||
        `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    );

    if (initialEntry) {
      const meta = initialEntry.metadata || {};
      setTitle(initialEntry.title || '');
      setEventDate(initialEntry.event_date || '');
      setAuthorRole(initialEntry.author_role || 'P1');

      const hasJournalMeta =
        meta.total_authors !== undefined ||
        meta.is_first_author !== undefined ||
        meta.is_corresponding_author !== undefined ||
        meta.is_co_author !== undefined;

      if (hasJournalMeta) {
        setTotalAuthors(String(meta.total_authors || 1));
        setIsFirstAuthor(Boolean(meta.is_first_author));
        setIsCorrespondingAuthor(Boolean(meta.is_corresponding_author));
        setIsCoAuthor(Boolean(meta.is_co_author));
        setFirstAndCorrespondingSame(Boolean(meta.first_and_corresponding_same));
      } else {
        const legacyP2 = initialEntry.author_role === 'P2';
        setTotalAuthors(legacyP2 ? '2' : '1');
        setIsFirstAuthor(!legacyP2);
        setIsCorrespondingAuthor(false);
        setIsCoAuthor(legacyP2);
        setFirstAndCorrespondingSame(legacyP2);
      }

      setProjectRole(initialEntry.project_role || 'PI');
      setSanctionedAmount(
        initialEntry.sanctioned_amount !== null &&
          initialEntry.sanctioned_amount !== undefined
          ? String(initialEntry.sanctioned_amount)
          : ''
      );
      setDurationYears(
        initialEntry.duration_years !== null &&
          initialEntry.duration_years !== undefined
          ? String(initialEntry.duration_years)
          : '1'
      );
      setAmountReceived(
        initialEntry.amount_received !== null &&
          initialEntry.amount_received !== undefined
          ? String(initialEntry.amount_received)
          : ''
      );
      setQuantity(String(meta.quantity || 1));
      if (Array.isArray(meta.phd_scholars) && meta.phd_scholars.length > 0) {
        setPhdScholars(
          meta.phd_scholars.map((item) => ({
            scholar_name: item.scholar_name || '',
            defence_date: item.defence_date || '',
            files: Array.isArray(item.files) ? item.files : [],
            links: Array.isArray(item.links) ? item.links : [],
            newLinkUrl: '',
            newLinkLabel: '',
            exat_url: item.exat_url || '',
          }))
        );
        setQuantity(String(meta.phd_scholars.length));
      } else if (category === 'D' && subcategory === 'PHD_AWARDED') {
        const count = Math.max(1, parseInt(meta.quantity, 10) || 1);
        const restored = Array.from({ length: count }, (_, idx) =>
          idx === 0
            ? {
                scholar_name: meta.scholar_name || '',
                defence_date: initialEntry.event_date || meta.defence_date || '',
                files: Array.isArray(initialEntry.files)
                  ? initialEntry.files
                  : [],
                links: Array.isArray(initialEntry.links)
                  ? initialEntry.links
                  : [],
                newLinkUrl: '',
                newLinkLabel: '',
                exat_url: initialEntry.exat_url || '',
              }
            : createEmptyPhdScholar()
        );
        setPhdScholars(restored);
        setQuantity(String(count));
      } else {
        setPhdScholars([createEmptyPhdScholar()]);
      }
      setTotalVacancies(
        meta.total_vacancies !== undefined ? String(meta.total_vacancies) : ''
      );
      setFilledVacancies(
        meta.filled_vacancies !== undefined ? String(meta.filled_vacancies) : ''
      );
      setDetailNote(meta.detail || '');
      setPublisher(meta.publisher || '');
      setIsbnNo(meta.isbn_no || '');
      setChapterTitle(meta.chapter_title || '');
      setPageNo(meta.page_no || '');
      setClientName(meta.client_name || '');
      setAwardedBy(meta.awarded_by || '');
      setEditorialRole(meta.editorial_role || '');
      setCollaborationType(meta.collaboration_type || '');
      setPlatformHoisted(meta.platform_hoisted || '');
      setFundedBy(meta.funded_by || '');
      setInfraAmount(
        meta.infra_amount !== undefined && meta.infra_amount !== null
          ? String(meta.infra_amount)
          : ''
      );
      setEventType(meta.event_type || '');
      setEventRole(meta.event_role || '');
      setGrantPurpose(meta.grant_purpose || '');
      setOrganizedBy(meta.organized_by || '');
      setSubmittedAgency(meta.submitted_agency || '');
      setQ1Q2Count(
        meta.q1_q2_count !== undefined ? String(meta.q1_q2_count) : '2'
      );
      setPresentationsCount(
        meta.presentations_count !== undefined
          ? String(meta.presentations_count)
          : '2'
      );
      setExatUrl(initialEntry.exat_url || '');
      setFiles(Array.isArray(initialEntry.files) ? initialEntry.files : []);
      setLinks(Array.isArray(initialEntry.links) ? initialEntry.links : []);
    } else {
      setTitle('');
      setEventDate('');
      setAuthorRole('P1');
      setTotalAuthors('');
      setIsFirstAuthor(false);
      setIsCorrespondingAuthor(false);
      setIsCoAuthor(false);
      setFirstAndCorrespondingSame(false);
      setProjectRole('PI');
      setSanctionedAmount('');
      setDurationYears('1');
      setAmountReceived('');
      setQuantity('1');
      setPhdScholars([createEmptyPhdScholar()]);
      setUploadingScholarIdx(null);
      setTotalVacancies('');
      setFilledVacancies('');
      setDetailNote('');
      setPublisher('');
      setIsbnNo('');
      setChapterTitle('');
      setPageNo('');
      setClientName('');
      setAwardedBy('');
      setEditorialRole('');
      setCollaborationType('');
      setPlatformHoisted('');
      setFundedBy('');
      setInfraAmount('');
      setEventType('');
      setEventRole('');
      setGrantPurpose('');
      setOrganizedBy('');
      setSubmittedAgency('');
      setQ1Q2Count('2');
      setPresentationsCount('2');
      setExatUrl('');
      setFiles([]);
      setLinks([]);
    }
  }, [isOpen, initialEntry, category, subcategory]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !uploadingFiles) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, uploadingFiles, onClose]);

  const rawAuthorCount = parseInt(totalAuthors, 10);
  const parsedTotalAuthors =
    Number.isFinite(rawAuthorCount) && rawAuthorCount >= 1
      ? rawAuthorCount
      : 1;
  const isSingleAuthor =
    Number.isFinite(rawAuthorCount) && rawAuthorCount === 1;

  function handleTotalAuthorsChange(val) {
    setTotalAuthors(val);
    const n = parseInt(val, 10);
    if (n === 1) {
      setIsCoAuthor(false);
    }
  }

  function handleToggleFirst(checked) {
    setIsFirstAuthor(checked);
    if (checked) {
      setIsCoAuthor(false);
    }
  }

  function handleToggleCorresponding(checked) {
    setIsCorrespondingAuthor(checked);
    if (checked) {
      setIsCoAuthor(false);
    }
  }

  function handleToggleCoAuthor(checked) {
    setIsCoAuthor(checked);
    if (checked) {
      setIsFirstAuthor(false);
      setIsCorrespondingAuthor(false);
    }
  }

  const journalAssessment = useMemo(() => {
    if (!isJournalPaper) return null;
    return calculateJournalAssessment({
      subcategory,
      totalAuthors: parsedTotalAuthors,
      isFirstAuthor,
      isCorrespondingAuthor,
      isCoAuthor,
      firstAndCorrespondingSame,
    });
  }, [
    isJournalPaper,
    subcategory,
    parsedTotalAuthors,
    isFirstAuthor,
    isCorrespondingAuthor,
    isCoAuthor,
    firstAndCorrespondingSame,
  ]);

  const fundingCalc = useMemo(() => {
    if (!isProjectSlab) return null;
    return calculateAnnualizedFundingSlab(
      sanctionedAmount,
      durationYears,
      projectRole
    );
  }, [isProjectSlab, sanctionedAmount, durationYears, projectRole]);

  const vacancyCalc = useMemo(() => {
    if (!isVacancyEntry) return null;
    return calculatePhdVacancySlab(totalVacancies, filledVacancies);
  }, [isVacancyEntry, totalVacancies, filledVacancies]);

  const effectiveSubcategory = useMemo(() => {
    if (isProjectSlab && fundingCalc?.slabCode) {
      return fundingCalc.slabCode;
    }
    if (isVacancyEntry && vacancyCalc?.slabCode) {
      return vacancyCalc.slabCode;
    }
    return subcategory;
  }, [isProjectSlab, fundingCalc, isVacancyEntry, vacancyCalc, subcategory]);

  const consultancyPoints = useMemo(() => {
    if (!isConsultancy) return 0;
    return calculateConsultancyPoints(amountReceived);
  }, [isConsultancy, amountReceived]);

  const computedPoints = useMemo(() => {
    if (isJournalPaper) {
      return journalAssessment?.awardPoints ?? 0;
    }
    if (isProjectSlab) {
      return fundingCalc?.points ?? 0;
    }
    if (isConsultancy) {
      return consultancyPoints;
    }
    if (isVacancyEntry) {
      return vacancyCalc?.points ?? 0;
    }
    return calculateEntryPoints({
      category,
      subcategory: effectiveSubcategory,
      track,
      authorRole,
      projectRole,
      sanctionedAmount,
      durationYears,
      amountReceived,
      quantity: isPhdAwarded ? phdScholars.length : quantity,
      totalVacancies,
      filledVacancies,
    });
  }, [
    isJournalPaper,
    journalAssessment,
    isProjectSlab,
    isConsultancy,
    isVacancyEntry,
    isPhdAwarded,
    phdScholars.length,
    fundingCalc,
    consultancyPoints,
    vacancyCalc,
    category,
    effectiveSubcategory,
    track,
    authorRole,
    projectRole,
    sanctionedAmount,
    durationYears,
    amountReceived,
    quantity,
    totalVacancies,
    filledVacancies,
  ]);

  if (!isOpen) return null;

  const catInfo = CATEGORIES[category];
  const subSpec =
    SCORING_LOOKUP[category]?.[effectiveSubcategory] ||
    SCORING_LOOKUP[category]?.[subcategory];

  const maxFiles = Number(settings?.max_files_per_achievement) || 4;
  const maxFileSizeMb = Number(settings?.max_file_size_mb) || 8;

  const duplicateOnceWarning =
    !initialEntry &&
    ['ACTIVE_PARTICIPATION', 'HIGH_IMPACT_PRESUBMISSION'].includes(subcategory) &&
    existingEntries.some((e) => e.subcategory === subcategory);

  function buildEntryPayload({
    nextFiles = files,
    nextLinks = links,
    nextPhdScholars = phdScholars,
    allowFallbackTitle = false,
  } = {}) {
    if (isPhdAwarded) {
      const normalizedScholars = nextPhdScholars.map((item, idx) => ({
        index: idx + 1,
        scholar_name: (item.scholar_name || '').trim(),
        defence_date: isPermittedDate(item.defence_date)
          ? item.defence_date
          : null,
        exat_url: (item.exat_url || '').trim() || null,
        files: Array.isArray(item.files) ? item.files : [],
        links: Array.isArray(item.links) ? item.links : [],
      }));

      const namesList = normalizedScholars
        .map((s) => s.scholar_name)
        .filter(Boolean);
      const count = normalizedScholars.length;
      const autoTitle =
        namesList.length > 0
          ? `${count === 1 ? 'Ph.D. Awarded' : `${count} Ph.D.s Awarded`} — ${namesList.join(', ')}`
          : allowFallbackTitle
          ? `${count === 1 ? 'Ph.D. Awarded' : `${count} Ph.D.s Awarded`} (Draft)`
          : `${count === 1 ? 'Ph.D. Awarded' : `${count} Ph.D.s Awarded`}`;

      const flattenedFiles = normalizedScholars.flatMap((s) =>
        (s.files || []).map((f) => ({
          ...f,
          scholarLabel: s.scholar_name || `Ph.D. #${s.index}`,
        }))
      );
      const flattenedLinks = normalizedScholars.flatMap((s) =>
        (s.links || []).map((l) => ({
          ...l,
          label: s.scholar_name
            ? `[${s.scholar_name}] ${l.label || l.url}`
            : l.label || l.url,
        }))
      );
      const firstExat =
        normalizedScholars.find((s) => s.exat_url)?.exat_url || null;

      return {
        id:
          draftEntryId ||
          initialEntry?.id ||
          `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        category,
        subcategory: effectiveSubcategory,
        title: autoTitle,
        event_date:
          normalizedScholars.find((s) => s.defence_date)?.defence_date || null,
        author_role: null,
        project_role: null,
        sanctioned_amount: null,
        duration_years: null,
        amount_received: null,
        claimed_points: calculateEntryPoints({
          category,
          subcategory: effectiveSubcategory,
          track,
          quantity: count,
        }),
        metadata: {
          ...(initialEntry?.metadata || {}),
          quantity: count,
          scholar_name: namesList.join(', '),
          defence_date:
            normalizedScholars.find((s) => s.defence_date)?.defence_date || null,
          phd_scholars: normalizedScholars,
        },
        files: flattenedFiles,
        links: flattenedLinks,
        exat_url: firstExat,
      };
    }

    const resolvedTitle =
      title.trim() ||
      (allowFallbackTitle
        ? `${subSpec?.label || subcategory} (Draft)`
        : isVacancyEntry
        ? 'Ph.D. Guide Vacancies Filled'
        : '');

    return {
      id:
        draftEntryId ||
        initialEntry?.id ||
        `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      subcategory: effectiveSubcategory,
      title: resolvedTitle,
      event_date: isPermittedDate(eventDate) ? eventDate : null,
      author_role:
        category === 'A'
          ? isJournalPaper
            ? isCoAuthor
              ? 'P2'
              : 'P1'
            : isBookOrChapter
            ? 'P1'
            : authorRole
          : null,
      project_role: category === 'B' ? projectRole : null,
      sanctioned_amount: isProjectSlab ? Number(sanctionedAmount) : null,
      duration_years: isProjectSlab ? Number(durationYears) : null,
      amount_received: isConsultancy ? Number(amountReceived) : null,
      claimed_points: computedPoints,
      metadata: {
        ...(initialEntry?.metadata || {}),
        detail: isBookChapter ? '' : detailNote.trim(),
        ...(isBookOrChapter
          ? {
              publisher: publisher.trim(),
              isbn_no: isbnNo.trim(),
            }
          : {}),
        ...(isBookChapter
          ? {
              chapter_title: chapterTitle.trim(),
              page_no: pageNo.trim(),
            }
          : {}),
        ...(isConsultancy ? { client_name: clientName.trim() } : {}),
        ...(isCategoryEAward || isBestPaperAward
          ? { awarded_by: awardedBy.trim() }
          : {}),
        ...(isEditorialReviewer ? { editorial_role: editorialRole.trim() } : {}),
        ...(isIntlCollaboration
          ? { collaboration_type: collaborationType }
          : {}),
        ...(isMoocNptel ? { platform_hoisted: platformHoisted.trim() } : {}),
        ...(isResearchInfra
          ? {
              funded_by: fundedBy.trim(),
              infra_amount: Number(infraAmount) || 0,
            }
          : {}),
        ...(isEventOrganized
          ? {
              event_type: eventType.trim(),
              event_role: eventRole.trim(),
            }
          : {}),
        ...(isActiveParticipation
          ? {
              event_role: eventRole.trim(),
            }
          : {}),
        ...(isHighImpactPreSub
          ? {
              q1_q2_count: Math.max(2, Math.floor(Number(q1Q2Count) || 0)),
              presentations_count: Math.max(
                2,
                Math.floor(Number(presentationsCount) || 0)
              ),
            }
          : {}),
        ...(isScholarTravelGrant
          ? {
              grant_purpose: grantPurpose.trim(),
              funded_by: fundedBy.trim(),
            }
          : {}),
        ...(isPaperPresentation
          ? {
              organized_by: organizedBy.trim(),
            }
          : {}),
        ...(isProjectSubmission
          ? {
              submitted_agency: submittedAgency.trim(),
            }
          : {}),
        annualized_amount: isProjectSlab ? fundingCalc?.annualizedAmount : undefined,
        ...(isQuantityBased
          ? { quantity: Math.max(1, parseInt(quantity, 10) || 1) }
          : { quantity: undefined }),
        ...(isVacancyEntry
          ? {
              total_vacancies: vacancyCalc?.totalVacancies || 0,
              filled_vacancies: vacancyCalc?.filledVacancies || 0,
              fill_percent: vacancyCalc?.fillPercent || 0,
            }
          : {}),
        ...(isJournalPaper
          ? {
              total_authors: parsedTotalAuthors,
              is_first_author: isFirstAuthor,
              is_corresponding_author: isCorrespondingAuthor,
              is_co_author: isCoAuthor,
              first_and_corresponding_same: firstAndCorrespondingSame,
              claimed_incentive: journalAssessment?.incentiveAmount || 0,
              award_reason: journalAssessment?.awardReason || '',
              incentive_reason: journalAssessment?.incentiveReason || '',
            }
          : {}),
      },
      files: nextFiles,
      links: nextLinks,
      exat_url: exatUrl.trim() || null,
    };
  }

  function handlePhdCountChange(rawCount) {
    const count = Math.min(25, Math.max(1, parseInt(rawCount, 10) || 1));
    setQuantity(String(count));
    setPhdScholars((prev) => {
      if (count === prev.length) return prev;
      if (count < prev.length) return prev.slice(0, count);
      return [
        ...prev,
        ...Array.from({ length: count - prev.length }, () =>
          createEmptyPhdScholar()
        ),
      ];
    });
  }

  function updatePhdScholarField(idx, field, value) {
    setPhdScholars((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  async function handlePhdFileSelect(scholarIdx, e) {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    const currentScholar = phdScholars[scholarIdx];
    const currentFiles = currentScholar?.files || [];
    setErrorMsg('');

    if (currentFiles.length + selected.length > maxFiles) {
      setErrorMsg(
        `Ph.D. #${scholarIdx + 1}: maximum ${maxFiles} files allowed (${currentFiles.length} attached).`
      );
      return;
    }

    setUploadingFiles(true);
    setUploadingScholarIdx(scholarIdx);
    const uploadedBatch = [];

    try {
      for (let i = 0; i < selected.length; i += 1) {
        const file = selected[i];
        setUploadStatusText(
          `Ph.D. #${scholarIdx + 1} — uploading ${i + 1}/${selected.length}: ${file.name}`
        );
        const uploaded = await uploadEvidenceFile({
          file,
          department: application?.department || 'General',
          track,
          applicantName:
            application?.applicant_name || application?.applicant_email || 'Applicant',
          category,
          subcategory: effectiveSubcategory,
          maxFileSizeMb,
        });
        uploadedBatch.push({
          ...uploaded,
          scholarLabel:
            currentScholar?.scholar_name?.trim() || `Ph.D. #${scholarIdx + 1}`,
        });
      }

      const nextScholars = phdScholars.map((item, i) =>
        i === scholarIdx
          ? { ...item, files: [...(item.files || []), ...uploadedBatch] }
          : item
      );
      setPhdScholars(nextScholars);

      if (onAutoSave) {
        setUploadStatusText('Saving uploaded file to draft…');
        await onAutoSave(
          buildEntryPayload({
            nextPhdScholars: nextScholars,
            allowFallbackTitle: true,
          })
        );
        setAutoSavedNotice(true);
      }
      setUploadStatusText('');
    } catch (err) {
      setErrorMsg(err.message || 'File upload or draft save failed.');
      setAutoSavedNotice(false);
      setUploadStatusText('');
    } finally {
      setUploadingFiles(false);
      setUploadingScholarIdx(null);
    }
  }

  async function handlePhdRemoveFile(scholarIdx, fileIdx) {
    const nextScholars = phdScholars.map((item, i) =>
      i === scholarIdx
        ? { ...item, files: (item.files || []).filter((_, f) => f !== fileIdx) }
        : item
    );
    setPhdScholars(nextScholars);
    const anyEvidence = nextScholars.some(
      (s) => (s.files || []).length > 0 || (s.links || []).length > 0
    );
    if (onAutoSave && anyEvidence) {
      try {
        await onAutoSave(
          buildEntryPayload({
            nextPhdScholars: nextScholars,
            allowFallbackTitle: true,
          })
        );
        setAutoSavedNotice(true);
      } catch (err) {
        setErrorMsg(err.message || 'Could not update draft files.');
      }
    }
  }

  async function handlePhdAddLink(scholarIdx) {
    setErrorMsg('');
    const current = phdScholars[scholarIdx];
    const trimmed = (current?.newLinkUrl || '').trim();
    if (!trimmed) return;

    if (!isValidHttpUrl(trimmed)) {
      setErrorMsg(
        `Ph.D. #${scholarIdx + 1}: enter a valid http:// or https:// hyperlink.`
      );
      return;
    }

    const nextScholars = phdScholars.map((item, i) =>
      i === scholarIdx
        ? {
            ...item,
            links: [
              ...(item.links || []),
              {
                url: trimmed,
                label: (item.newLinkLabel || '').trim() || trimmed,
              },
            ],
            newLinkUrl: '',
            newLinkLabel: '',
          }
        : item
    );
    setPhdScholars(nextScholars);

    if (onAutoSave) {
      try {
        await onAutoSave(
          buildEntryPayload({
            nextPhdScholars: nextScholars,
            allowFallbackTitle: true,
          })
        );
        setAutoSavedNotice(true);
      } catch (err) {
        setErrorMsg(err.message || 'Could not save hyperlink to draft.');
        setAutoSavedNotice(false);
      }
    }
  }

  async function handlePhdRemoveLink(scholarIdx, linkIdx) {
    const nextScholars = phdScholars.map((item, i) =>
      i === scholarIdx
        ? { ...item, links: (item.links || []).filter((_, l) => l !== linkIdx) }
        : item
    );
    setPhdScholars(nextScholars);
    const anyEvidence = nextScholars.some(
      (s) => (s.files || []).length > 0 || (s.links || []).length > 0
    );
    if (onAutoSave && anyEvidence) {
      try {
        await onAutoSave(
          buildEntryPayload({
            nextPhdScholars: nextScholars,
            allowFallbackTitle: true,
          })
        );
        setAutoSavedNotice(true);
      } catch (err) {
        setErrorMsg(err.message || 'Could not update draft links.');
      }
    }
  }

  async function handleFileSelect(e) {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    setErrorMsg('');

    if (files.length + selected.length > maxFiles) {
      setErrorMsg(
        `Maximum ${maxFiles} files allowed per achievement (${files.length} attached).`
      );
      return;
    }

    setUploadingFiles(true);
    const uploadedBatch = [];

    try {
      for (let i = 0; i < selected.length; i += 1) {
        const file = selected[i];
        setUploadStatusText(`Uploading ${i + 1}/${selected.length}: ${file.name}`);
        const uploaded = await uploadEvidenceFile({
          file,
          department: application?.department || 'General',
          track,
          applicantName:
            application?.applicant_name || application?.applicant_email || 'Applicant',
          category,
          subcategory: effectiveSubcategory,
          maxFileSizeMb,
        });
        uploadedBatch.push(uploaded);
      }
      const nextFiles = [...files, ...uploadedBatch];
      setFiles(nextFiles);
      if (onAutoSave) {
        setUploadStatusText('Saving uploaded file to draft…');
        await onAutoSave(
          buildEntryPayload({ nextFiles, nextLinks: links, allowFallbackTitle: true })
        );
        setAutoSavedNotice(true);
      }
      setUploadStatusText('');
    } catch (err) {
      setErrorMsg(err.message || 'File upload or draft save failed.');
      setAutoSavedNotice(false);
      setUploadStatusText('');
    } finally {
      setUploadingFiles(false);
    }
  }

  async function handleAddLink() {
    setErrorMsg('');
    const trimmed = newLinkUrl.trim();
    if (!trimmed) return;

    if (!isValidHttpUrl(trimmed)) {
      setErrorMsg('Enter a valid http:// or https:// hyperlink.');
      return;
    }

    const nextLinks = [
      ...links,
      {
        url: trimmed,
        label: newLinkLabel.trim() || trimmed,
      },
    ];
    setLinks(nextLinks);
    setNewLinkUrl('');
    setNewLinkLabel('');
    if (onAutoSave) {
      try {
        await onAutoSave(
          buildEntryPayload({ nextFiles: files, nextLinks, allowFallbackTitle: true })
        );
        setAutoSavedNotice(true);
      } catch (err) {
        setErrorMsg(err.message || 'Could not save hyperlink to draft.');
        setAutoSavedNotice(false);
      }
    }
  }

  async function handleRemoveFile(index) {
    const nextFiles = files.filter((_, idx) => idx !== index);
    setFiles(nextFiles);
    if (onAutoSave && (nextFiles.length > 0 || links.length > 0)) {
      try {
        await onAutoSave(
          buildEntryPayload({ nextFiles, nextLinks: links, allowFallbackTitle: true })
        );
        setAutoSavedNotice(true);
      } catch (err) {
        setErrorMsg(err.message || 'Could not update draft files.');
      }
    }
  }

  async function handleRemoveLink(index) {
    const nextLinks = links.filter((_, idx) => idx !== index);
    setLinks(nextLinks);
    if (onAutoSave && (files.length > 0 || nextLinks.length > 0)) {
      try {
        await onAutoSave(
          buildEntryPayload({ nextFiles: files, nextLinks, allowFallbackTitle: true })
        );
        setAutoSavedNotice(true);
      } catch (err) {
        setErrorMsg(err.message || 'Could not update draft links.');
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');

    if (isPhdAwarded) {
      if (phdScholars.length < 1) {
        setErrorMsg('Select at least 1 Ph.D. awarded.');
        return;
      }

      for (let i = 0; i < phdScholars.length; i += 1) {
        const s = phdScholars[i];
        const label = `Ph.D. #${i + 1}`;
        if (!s.scholar_name.trim()) {
          setErrorMsg(`${label}: Enter Name of Scholar.`);
          return;
        }
        if (!s.defence_date || !isPermittedDate(s.defence_date)) {
          setErrorMsg(
            allowAnyDate
              ? `${label}: Select Date of Defence.`
              : `${label}: Date of Defence must be between 01-12-2025 and 30-11-2026.`
          );
          return;
        }
        if ((s.files || []).length === 0 && (s.links || []).length === 0) {
          setErrorMsg(
            `${label}: Attach at least one proof file or external hyperlink.`
          );
          return;
        }
        if ((s.exat_url || '').trim() && !isValidHttpUrl(s.exat_url)) {
          setErrorMsg(
            `${label}: EXAT reference URL must start with http:// or https://.`
          );
          return;
        }
      }

      const entryPayload = buildEntryPayload({ allowFallbackTitle: false });

      try {
        setUploadingFiles(true);
        setUploadStatusText('Saving entry…');
        await onSave(entryPayload);
        setUploadStatusText('');
        onClose();
      } catch (err) {
        setErrorMsg(err.message || 'Could not save entry to database.');
        setUploadStatusText('');
      } finally {
        setUploadingFiles(false);
      }
      return;
    }

    if (!isVacancyEntry && !title.trim()) {
      setErrorMsg(
        isBookOrChapter
          ? 'Enter the Title of the Book.'
          : isPatent
          ? 'Enter the Title of Patent.'
          : isConsultancy
          ? 'Enter the Name of Consultancy.'
          : isCategoryEAward
          ? 'Enter the Name of the Award.'
          : isEditorialReviewer
          ? 'Enter the Name of the Journal.'
          : isIntlCollaboration
          ? 'Enter the Name of Collaboration.'
          : isMoocNptel
          ? 'Enter the Title of the Course.'
          : isResearchInfra
          ? 'Enter the Source of Fund.'
          : isEventOrganized
          ? 'Enter the Name of the Event organized.'
          : isScholarTravelGrant
          ? 'Enter the Name of Grant/Fund Received.'
          : isPaperPresentation || isActiveParticipation
          ? 'Enter the Name of Event.'
          : isBestPaperAward
          ? 'Enter the Name of Best Paper Award.'
          : isHighImpactPreSub
          ? 'Specify the Claim.'
          : isProjectSubmission
          ? 'Enter the Title of Project.'
          : isProjectSlab
          ? 'Enter the Name of Project.'
          : isTechTransfer
          ? 'Enter the Name the Knowledge Transfer.'
          : 'Enter an achievement title or citation.'
      );
      return;
    }

    if (!eventDate) {
      setErrorMsg(
        allowAnyDate
          ? 'Select a date.'
          : 'Select a date between 01-12-2025 and 30-11-2026.'
      );
      return;
    }

    if (!isPermittedDate(eventDate)) {
      setErrorMsg('Date must be between 01-12-2025 and 30-11-2026.');
      return;
    }

    if (isBookOrChapter) {
      if (!publisher.trim()) {
        setErrorMsg('Enter the Publisher.');
        return;
      }
      if (!isbnNo.trim()) {
        setErrorMsg('Enter the ISBN No.');
        return;
      }
    }

    if (isBookChapter) {
      if (!chapterTitle.trim()) {
        setErrorMsg('Enter the Title of the Chapter.');
        return;
      }
      if (!pageNo.trim()) {
        setErrorMsg('Enter the Page No.');
        return;
      }
    }

    if (isVacancyEntry) {
      const totalV = parseInt(totalVacancies, 10);
      const filledV = parseInt(filledVacancies, 10);
      if (!(totalV > 0) || !Number.isFinite(filledV) || filledV < 0 || filledV > totalV) {
        setErrorMsg(
          'Enter valid No. of Vacancies (> 0) and Vacancies filled (0 to total).'
        );
        return;
      }
    }

    if (isQuantityBased && !(parseInt(quantity, 10) >= 1)) {
      setErrorMsg('Enter a valid count (n >= 1).');
      return;
    }

    if (isJournalPaper) {
      if (!(parseInt(totalAuthors, 10) >= 1)) {
        setErrorMsg('Enter the total number of authors (at least 1).');
        return;
      }
      if (!isFirstAuthor && !isCorrespondingAuthor && !isCoAuthor) {
        setErrorMsg(
          'Select your role: First author, Corresponding author, or Co-author.'
        );
        return;
      }
    }

    if (isProjectSlab) {
      if (!(Number(sanctionedAmount) > 0) || !(Number(durationYears) > 0)) {
        setErrorMsg('Enter positive sanctioned amount and duration (years).');
        return;
      }
    }

    if (isProjectSubmission && !submittedAgency.trim()) {
      setErrorMsg('Enter the Agency to which submitted.');
      return;
    }

    if (isConsultancy) {
      if (!clientName.trim()) {
        setErrorMsg('Enter the Name of Client.');
        return;
      }
      if (!(Number(amountReceived) > 0)) {
        setErrorMsg('Enter the consultancy amount received in INR.');
        return;
      }
    }

    if ((isCategoryEAward || isBestPaperAward) && !awardedBy.trim()) {
      setErrorMsg('Enter who awarded the recognition (Awarded by).');
      return;
    }
    if (isActiveParticipation && !eventRole.trim()) {
      setErrorMsg('Enter the Role Played in the event.');
      return;
    }
    if (isHighImpactPreSub) {
      const qCount = Math.floor(Number(q1Q2Count));
      const pCount = Math.floor(Number(presentationsCount));
      if (!Number.isFinite(qCount) || qCount < 2) {
        setErrorMsg(
          'Number of Q1/Q2 Publications must be at least 2 for High-Impact PhD Pre-Submission.'
        );
        return;
      }
      if (!Number.isFinite(pCount) || pCount < 2) {
        setErrorMsg(
          'Number of Presentations must be at least 2 for High-Impact PhD Pre-Submission.'
        );
        return;
      }
    }

    if (isEditorialReviewer && !editorialRole.trim()) {
      setErrorMsg('Enter the Role played.');
      return;
    }

    if (isIntlCollaboration && !collaborationType) {
      setErrorMsg('Select the Type of Collaboration.');
      return;
    }

    if (isMoocNptel && !platformHoisted.trim()) {
      setErrorMsg('Enter the Platform hoisted.');
      return;
    }

    if (isResearchInfra) {
      if (!fundedBy.trim()) {
        setErrorMsg('Enter who funded the infrastructure (Funded by).');
        return;
      }
      if (!(Number(infraAmount) > 0)) {
        setErrorMsg('Enter a valid funding Amount.');
        return;
      }
    }

    if (isEventOrganized) {
      if (!eventType.trim()) {
        setErrorMsg('Enter the Type of Event.');
        return;
      }
      if (!eventRole.trim()) {
        setErrorMsg('Enter the Role Played.');
        return;
      }
    }

    if (isScholarTravelGrant) {
      if (!grantPurpose.trim()) {
        setErrorMsg('Enter the Purpose of Grant/Fund.');
        return;
      }
      if (!fundedBy.trim()) {
        setErrorMsg('Enter who funded the grant/fund (Funded by).');
        return;
      }
    }

    if (isPaperPresentation && !organizedBy.trim()) {
      setErrorMsg('Enter who organized the event (Organized by).');
      return;
    }

    if (files.length === 0 && links.length === 0) {
      setErrorMsg('Attach at least one evidence file or external hyperlink.');
      return;
    }

    if (exatUrl.trim() && !isValidHttpUrl(exatUrl)) {
      setErrorMsg('EXAT reference URL must start with http:// or https://.');
      return;
    }

    const entryPayload = buildEntryPayload({
      nextFiles: files,
      nextLinks: links,
      allowFallbackTitle: false,
    });

    try {
      setUploadingFiles(true);
      setUploadStatusText('Saving entry…');
      await onSave(entryPayload);
      setUploadStatusText('');
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Could not save entry to database.');
      setUploadStatusText('');
    } finally {
      setUploadingFiles(false);
    }
  }

  const leadChecked = isFirstAuthor || isCorrespondingAuthor;
  const coAuthorDisabled = leadChecked || isSingleAuthor;
  const leadDisabled = isCoAuthor;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white"
        role="dialog"
        aria-modal="true"
        aria-label="Achievement Entry"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Category {category} · {catInfo?.name}
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-slate-900">
              {initialEntry ? 'Edit Entry' : 'Add Entry'}
            </h2>
            <p className="text-xs text-slate-500">{subSpec?.label || subcategory}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={uploadingFiles}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
        >
          {catInfo?.overlapNote && (
            <p className="border-l-2 border-slate-300 pl-3 text-xs text-slate-600">
              {catInfo.overlapNote}
            </p>
          )}

          {duplicateOnceWarning && (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Note: An entry already exists for {subSpec?.label} (limited to once per
              period/overall).
            </p>
          )}

          {errorMsg && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {errorMsg}
            </p>
          )}

          {!isPhdAwarded && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isBookOrChapter
                    ? 'Title of the Book'
                    : isPatent
                    ? 'Title of Patent'
                    : isConsultancy
                    ? 'Name of Consultancy'
                    : isVacancyEntry
                    ? 'Any details on Guideship'
                    : isCategoryEAward
                    ? 'Name of the Award'
                    : isEditorialReviewer
                    ? 'Name of the Journal'
                    : isIntlCollaboration
                    ? 'Name of Collaboration'
                    : isMoocNptel
                    ? 'Title of the Course'
                    : isResearchInfra
                    ? 'Source of Fund'
                    : isEventOrganized
                    ? 'Name of the Event organized'
                    : isScholarTravelGrant
                    ? 'Name of Grant/Fund Received'
                    : isPaperPresentation || isActiveParticipation
                    ? 'Name of Event'
                    : isBestPaperAward
                    ? 'Name of Best Paper Award'
                    : isHighImpactPreSub
                    ? 'Specify the Claim'
                    : isProjectSubmission
                    ? 'Title of Project'
                    : isProjectSlab
                    ? 'Name of Project'
                    : isTechTransfer
                    ? 'Name the Knowledge Transfer'
                    : 'Title / Citation'}{' '}
                  {isVacancyEntry ? (
                    <span className="text-slate-400">(optional)</span>
                  ) : (
                    <span className="text-rose-600">*</span>
                  )}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isBookOrChapter
                      ? 'Enter the title of the book'
                      : isPatent
                      ? 'Enter patent title'
                      : isConsultancy
                      ? 'Enter name of consultancy'
                      : isVacancyEntry
                      ? 'Optional details on guideship / research centre'
                      : isCategoryEAward
                      ? 'Enter name of the award'
                      : isEditorialReviewer
                      ? 'Enter Scopus / WoS journal name'
                      : isIntlCollaboration
                      ? 'Enter collaboration name or partner institution'
                      : isMoocNptel
                      ? 'Enter title of the MOOC / NPTEL course'
                      : isResearchInfra
                      ? 'Enter source of fund'
                      : isEventOrganized
                      ? 'Enter name of the event organized'
                      : isScholarTravelGrant
                      ? 'Enter name of grant / fund received'
                      : isPaperPresentation || isActiveParticipation
                      ? 'Enter name of conference / event'
                      : isBestPaperAward
                      ? 'Enter name of Best Paper Award'
                      : isHighImpactPreSub
                      ? 'Specify details of the PhD pre-submission claim'
                      : isProjectSubmission
                      ? 'Enter title of project'
                      : isProjectSlab
                      ? 'Enter name of project'
                      : isTechTransfer
                      ? 'Enter name of technology transfer or commercialization'
                      : 'Paper, project, patent, or award title'
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required={!isVacancyEntry}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isJournalPaper || isBookOrChapter
                    ? 'Date of Publication'
                    : isGrantedPatent
                    ? 'Date of Granting'
                    : isFiledPatent
                    ? 'Date of Filing'
                    : isConsultancy
                    ? 'Date of Consultancy'
                    : isVacancyEntry
                    ? 'As on Date'
                    : isCategoryEAward || isBestPaperAward
                    ? 'Date of Award'
                    : isEditorialReviewer
                    ? 'Date of Journal Issue'
                    : isIntlCollaboration
                    ? 'Date of Collaboration'
                    : isMoocNptel
                    ? 'Date of Hoisting'
                    : isResearchInfra
                    ? 'Date of Funding'
                    : isEventOrganized ||
                      isPaperPresentation ||
                      isActiveParticipation
                    ? 'Date of Event'
                    : isHighImpactPreSub
                    ? 'Date of Pre-Submission'
                    : isProjectSlab
                    ? 'Sanctioned Date'
                    : isProjectSubmission
                    ? 'Date of Submission'
                    : 'Date'} <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  min={allowAnyDate ? undefined : minDate}
                  max={allowAnyDate ? undefined : maxDate}
                  value={eventDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEventDate(val);
                    if (
                      !allowAnyDate &&
                      /^\d{4}-\d{2}-\d{2}$/.test(val) &&
                      Number(val.slice(0, 4)) >= 1000
                    ) {
                      if (!isValidAssessmentDate(val)) {
                        setErrorMsg('Date must be between 01-12-2025 and 30-11-2026.');
                      } else if (errorMsg.includes('01-12-2025 and 30-11-2026')) {
                        setErrorMsg('');
                      }
                    }
                  }}
                  onBlur={() => {
                    if (!allowAnyDate && eventDate && !isValidAssessmentDate(eventDate)) {
                      setEventDate('');
                      setErrorMsg('Date must be between 01-12-2025 and 30-11-2026.');
                    }
                  }}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  {allowAnyDate
                    ? 'Any date permitted (Lifetime)'
                    : '01-12-2025 to 30-11-2026'}
                </p>
              </div>
            </div>
          )}

          {isBookOrChapter && (
            <div className="border-t border-slate-200 pt-4 space-y-4">
              {isBookChapter && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Title of the Chapter <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={chapterTitle}
                      onChange={(e) => setChapterTitle(e.target.value)}
                      placeholder="Enter chapter title"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Page No. <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={pageNo}
                      onChange={(e) => setPageNo(e.target.value)}
                      placeholder="e.g., 45–68"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Publisher <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={publisher}
                    onChange={(e) => setPublisher(e.target.value)}
                    placeholder="Publisher name"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    ISBN No <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={isbnNo}
                    onChange={(e) => setIsbnNo(e.target.value)}
                    placeholder="e.g., 978-3-16-148410-0"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {/* Q1–Q4 JOURNAL PUBLICATIONS: Total Authors + 3 Mutually-Exclusive Checkboxes */}
          {isJournalPaper && (
            <div className="border-t border-slate-200 pt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="total-authors-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    How many authors are there in this journal paper?{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Specify the total number of authors and your authorship role.
                  </p>
                </div>
                <input
                  id="total-authors-input"
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  value={totalAuthors}
                  onChange={(e) => handleTotalAuthorsChange(e.target.value)}
                  placeholder="e.g., 2"
                  className="w-24 rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  Authorship Role <span className="text-rose-600">*</span>
                </p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <label
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition ${
                      leadDisabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                        : isFirstAuthor
                          ? 'cursor-pointer border-navy-800 bg-navy-50 font-medium text-navy-900'
                          : 'cursor-pointer border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={leadDisabled}
                      checked={isFirstAuthor}
                      onChange={(e) => handleToggleFirst(e.target.checked)}
                      className="h-4 w-4 rounded accent-navy-800"
                    />
                    <span>First Author</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition ${
                      leadDisabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                        : isCorrespondingAuthor
                          ? 'cursor-pointer border-navy-800 bg-navy-50 font-medium text-navy-900'
                          : 'cursor-pointer border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={leadDisabled}
                      checked={isCorrespondingAuthor}
                      onChange={(e) => handleToggleCorresponding(e.target.checked)}
                      className="h-4 w-4 rounded accent-navy-800"
                    />
                    <span>Corresponding Author</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition ${
                      coAuthorDisabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                        : isCoAuthor
                          ? 'cursor-pointer border-navy-800 bg-navy-50 font-medium text-navy-900'
                          : 'cursor-pointer border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={coAuthorDisabled}
                      checked={isCoAuthor}
                      onChange={(e) => handleToggleCoAuthor(e.target.checked)}
                      className="h-4 w-4 rounded accent-navy-800"
                    />
                    <span>Co-Author</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Non-Journal Category A Authorship Role (excluded for Books & Book Chapters) */}
          {category === 'A' && !isJournalPaper && !isBookOrChapter && (
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  Authorship Role
                </label>
                {subSpec?.equalForAllAuthors && (
                  <span className="text-[11px] text-slate-500">
                    Applies to all authors
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { code: 'P1', label: 'First / Corresponding (P1)' },
                  { code: 'P2', label: 'Co-Author (P2)' },
                ].map((opt) => (
                  <label
                    key={opt.code}
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs cursor-pointer ${
                      authorRole === opt.code
                        ? 'border-navy-800 bg-navy-50 text-navy-900 font-medium'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="authorRole"
                      value={opt.code}
                      checked={authorRole === opt.code}
                      onChange={() => setAuthorRole(opt.code)}
                      className="accent-navy-800"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {isProjectSlab && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <p className="text-xs font-medium text-slate-700">
                Annualized Funding Slab Calculator
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Sanctioned (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={sanctionedAmount}
                    onChange={(e) => setSanctionedAmount(e.target.value)}
                    placeholder="1200000"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Duration (yrs) *
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={durationYears}
                    onChange={(e) => setDurationYears(e.target.value)}
                    placeholder="2"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">Role</label>
                  <select
                    value={projectRole}
                    onChange={(e) => setProjectRole(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-navy-800 focus:outline-none"
                  >
                    <option value="PI">Principal Investigator (PI)</option>
                    <option value="CO_PI">Co-Principal Investigator (Co-PI)</option>
                  </select>
                </div>
              </div>
              <p className="text-xs text-slate-600">
                Annualized:{' '}
                <strong className="tabular-nums text-slate-900">
                  ₹{(fundingCalc?.annualizedAmount || 0).toLocaleString('en-IN')}/yr
                </strong>{' '}
                ·{' '}
                <span className="font-medium text-navy-800">
                  {fundingCalc?.label}
                </span>
              </p>
            </div>
          )}

          {category === 'B' && subcategory === 'EXT_TRAVEL_GRANT_FAC' && (
            <p className="border-t border-slate-200 pt-4 text-xs text-slate-600">
              Investigator Role:{' '}
              <strong className="text-slate-900">
                Principal Investigator (PI) / Recipient
              </strong>{' '}
              (Co-PI: N/A)
            </p>
          )}

          {isProjectSubmission && (
            <div className="border-t border-slate-200 pt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Agency to which submitted <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={submittedAgency}
                  onChange={(e) => setSubmittedAgency(e.target.value)}
                  placeholder="e.g., DST, SERB, ICSSR, UGC, DBT"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Investigator Role
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {['PI', 'CO_PI'].map((roleKey) => (
                    <label
                      key={roleKey}
                      className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs cursor-pointer ${
                        projectRole === roleKey
                          ? 'border-navy-800 bg-navy-50 text-navy-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="projectRoleNonSlab"
                        value={roleKey}
                        checked={projectRole === roleKey}
                        onChange={() => setProjectRole(roleKey)}
                        className="accent-navy-800"
                      />
                      <span>
                        {roleKey === 'PI'
                          ? 'Principal Investigator (PI)'
                          : 'Co-Principal Investigator (Co-PI)'}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {isPhdAwarded && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="phd-count-select"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Number of Ph.D.s Awarded <span className="text-rose-600">*</span>
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Enter scholar name, date of defence, and proof for each awarded Ph.D.
                  </p>
                </div>
                <select
                  id="phd-count-select"
                  value={phdScholars.length}
                  disabled={uploadingFiles}
                  onChange={(e) => handlePhdCountChange(e.target.value)}
                  className="w-24 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                >
                  {Array.from(
                    { length: Math.max(15, phdScholars.length) },
                    (_, i) => i + 1
                  ).map((num) => (
                    <option key={num} value={num}>
                      {num}
                    </option>
                  ))}
                </select>
              </div>

              {autoSavedNotice && (
                <p className="text-[11px] text-emerald-700">
                  Uploaded evidence auto-saved to draft
                </p>
              )}

              <div className="space-y-4">
                {phdScholars.map((scholar, idx) => {
                  const sFiles = scholar.files || [];
                  const sLinks = scholar.links || [];
                  const uploadingThis = uploadingFiles && uploadingScholarIdx === idx;

                  return (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-[#FAFAFA] p-4 space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-navy-800">
                          Ph.D. #{idx + 1}
                        </h3>
                        <span className="tabular-nums text-[11px] text-slate-500">
                          {sFiles.length} file(s) · {sLinks.length} link(s)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-700">
                            Name of Scholar <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="text"
                            value={scholar.scholar_name}
                            onChange={(e) =>
                              updatePhdScholarField(
                                idx,
                                'scholar_name',
                                e.target.value
                              )
                            }
                            placeholder="Full name of Ph.D. scholar"
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-navy-800 focus:outline-none"
                            required
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-700">
                            Date of Defence <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="date"
                            min={allowAnyDate ? undefined : minDate}
                            max={allowAnyDate ? undefined : maxDate}
                            value={scholar.defence_date}
                            onChange={(e) => {
                              const val = e.target.value;
                              updatePhdScholarField(idx, 'defence_date', val);
                              if (
                                !allowAnyDate &&
                                /^\d{4}-\d{2}-\d{2}$/.test(val) &&
                                Number(val.slice(0, 4)) >= 1000
                              ) {
                                if (!isValidAssessmentDate(val)) {
                                  setErrorMsg(
                                    `Ph.D. #${idx + 1}: Date of Defence must be between 01-12-2025 and 30-11-2026.`
                                  );
                                } else if (errorMsg.includes('01-12-2025 and 30-11-2026')) {
                                  setErrorMsg('');
                                }
                              }
                            }}
                            onBlur={() => {
                              if (
                                !allowAnyDate &&
                                scholar.defence_date &&
                                !isValidAssessmentDate(scholar.defence_date)
                              ) {
                                updatePhdScholarField(idx, 'defence_date', '');
                                setErrorMsg(
                                  `Ph.D. #${idx + 1}: Date of Defence must be between 01-12-2025 and 30-11-2026.`
                                );
                              }
                            }}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-navy-800 focus:outline-none"
                            required
                          />
                          <p className="mt-1 text-[11px] text-slate-400">
                            {allowAnyDate
                              ? 'Any date permitted (Lifetime)'
                              : '01-12-2025 to 30-11-2026'}
                          </p>
                        </div>
                      </div>

                      {/* Evidence Files for this PhD */}
                      <div className="space-y-2 border-t border-slate-200 pt-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            Proof of Defence (PDF / JPG / PNG · max {maxFileSizeMb} MB)
                          </span>
                          <span className="tabular-nums text-slate-500">
                            {sFiles.length} / {maxFiles}
                          </span>
                        </div>

                        <label
                          className={`flex items-center justify-center gap-2 rounded-md border border-dashed px-3 py-2.5 text-xs transition ${
                            sFiles.length >= maxFiles || uploadingFiles
                              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                              : 'cursor-pointer border-slate-300 bg-white text-slate-700 hover:border-navy-800'
                          }`}
                        >
                          {uploadingThis ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-navy-800" />
                              <span>{uploadStatusText || 'Uploading…'}</span>
                            </>
                          ) : (
                            <>
                              <FileUp className="h-3.5 w-3.5 text-slate-500" />
                              <span>
                                {sFiles.length >= maxFiles
                                  ? 'File limit reached'
                                  : `Upload proof for Ph.D. #${idx + 1}`}
                              </span>
                            </>
                          )}
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                            disabled={sFiles.length >= maxFiles || uploadingFiles}
                            onChange={(e) => handlePhdFileSelect(idx, e)}
                            className="sr-only"
                          />
                        </label>

                        {sFiles.length > 0 && (
                          <ul className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                            {sFiles.map((file, fIdx) => (
                              <li
                                key={`${file.fileId || file.name}-${fIdx}`}
                                className="flex items-center justify-between gap-3 px-3 py-1.5 text-xs"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <Paperclip className="h-3 w-3 shrink-0 text-slate-400" />
                                  <span className="truncate text-slate-800">
                                    {file.name}
                                  </span>
                                  {file.previewUrl && (
                                    <a
                                      href={file.previewUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex shrink-0 items-center gap-1 text-navy-800 hover:underline"
                                    >
                                      Preview <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handlePhdRemoveFile(idx, fIdx)}
                                  className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                                  aria-label={`Remove ${file.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* External Hyperlinks for this PhD */}
                      <div className="space-y-2 border-t border-slate-200 pt-3">
                        <label className="block text-xs font-medium text-slate-700">
                          External Hyperlinks (University Notification / Drive Link)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={scholar.newLinkUrl || ''}
                            onChange={(e) =>
                              updatePhdScholarField(
                                idx,
                                'newLinkUrl',
                                e.target.value
                              )
                            }
                            placeholder="https://..."
                            className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={scholar.newLinkLabel || ''}
                            onChange={(e) =>
                              updatePhdScholarField(
                                idx,
                                'newLinkLabel',
                                e.target.value
                              )
                            }
                            placeholder="Label (optional)"
                            className="w-28 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handlePhdAddLink(idx)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </button>
                        </div>

                        {sLinks.length > 0 && (
                          <ul className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                            {sLinks.map((item, lIdx) => (
                              <li
                                key={`${item.url}-${lIdx}`}
                                className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                              >
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex min-w-0 items-center gap-1.5 text-navy-800 hover:underline"
                                >
                                  <Link2 className="h-3 w-3 shrink-0" />
                                  <span className="truncate">
                                    {item.label || item.url}
                                  </span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handlePhdRemoveLink(idx, lIdx)}
                                  className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                                  aria-label="Remove hyperlink"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          EXAT Reference URL{' '}
                          <span className="text-slate-400">(optional)</span>
                        </label>
                        <input
                          type="url"
                          value={scholar.exat_url || ''}
                          onChange={(e) =>
                            updatePhdScholarField(idx, 'exat_url', e.target.value)
                          }
                          placeholder="https://..."
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isQuantityBased && !isPhdAwarded && (
            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Number (n) <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-32 rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                required
              />
            </div>
          )}

          {isVacancyEntry && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    No. of Vacancies <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={totalVacancies}
                    onChange={(e) => setTotalVacancies(e.target.value)}
                    placeholder="e.g., 4"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Vacancies Filled <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={filledVacancies}
                    onChange={(e) => setFilledVacancies(e.target.value)}
                    placeholder="e.g., 3"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                    required
                  />
                </div>
              </div>
              {vacancyCalc?.slabCode && (
                <p className="text-xs text-slate-600 tabular-nums">
                  Vacancies filled: <strong>{vacancyCalc.fillPercent}%</strong>
                </p>
              )}
            </div>
          )}

          {isConsultancy && (
            <div className="border-t border-slate-200 pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Name of Client <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Client / industry organization name"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-navy-800 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Consultancy Amount Received (₹) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  placeholder="28000"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                  required
                />
              </div>
            </div>
          )}

          {(isCategoryEAward || isBestPaperAward) && (
            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Awarded by <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={awardedBy}
                onChange={(e) => setAwardedBy(e.target.value)}
                placeholder="Awarding body, government agency, or society"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                required
              />
            </div>
          )}

          {isEditorialReviewer && (
            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Role played <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={editorialRole}
                onChange={(e) => setEditorialRole(e.target.value)}
                placeholder="e.g., Editor, Associate Editor, Editorial Board Member, Peer Reviewer"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                required
              />
            </div>
          )}

          {isIntlCollaboration && (
            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Type of Collaboration <span className="text-rose-600">*</span>
              </label>
              <select
                value={collaborationType}
                onChange={(e) => setCollaborationType(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                required
              >
                <option value="">Select type of collaboration…</option>
                {COLLABORATION_TYPES.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isMoocNptel && (
            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Platform hoisted <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={platformHoisted}
                onChange={(e) => setPlatformHoisted(e.target.value)}
                placeholder="e.g., SWAYAM, NPTEL, Coursera, edX"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                required
              />
            </div>
          )}

          {isResearchInfra && (
            <div className="border-t border-slate-200 pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Funded by <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={fundedBy}
                  onChange={(e) => setFundedBy(e.target.value)}
                  placeholder="Funding agency / scheme / donor"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Amount (₹) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={infraAmount}
                  onChange={(e) => setInfraAmount(e.target.value)}
                  placeholder="e.g., 2500000"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
            </div>
          )}

          {isEventOrganized && (
            <div className="border-t border-slate-200 pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Type of Event <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  placeholder="e.g., Workshop, Conference, Seminar"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Role Played <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={eventRole}
                  onChange={(e) => setEventRole(e.target.value)}
                  placeholder="e.g., Coordinator, Convener"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
            </div>
          )}

          {isScholarTravelGrant && (
            <div className="border-t border-slate-200 pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Purpose of Grant/Fund <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={grantPurpose}
                  onChange={(e) => setGrantPurpose(e.target.value)}
                  placeholder="e.g., International conference travel, fellowship"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Funded by <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={fundedBy}
                  onChange={(e) => setFundedBy(e.target.value)}
                  placeholder="Funding agency / organization"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
            </div>
          )}

          {isPaperPresentation && (
            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Organized by <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={organizedBy}
                onChange={(e) => setOrganizedBy(e.target.value)}
                placeholder="Host institution, society, or department"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                required
              />
            </div>
          )}

          {isActiveParticipation && (
            <div className="border-t border-slate-200 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Role Played <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={eventRole}
                onChange={(e) => setEventRole(e.target.value)}
                placeholder="e.g., Presenter, Volunteer, Organizing Committee Member"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                required
              />
            </div>
          )}

          {isHighImpactPreSub && (
            <div className="border-t border-slate-200 pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Number of Q1/Q2 Publications <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min="2"
                  step="1"
                  value={q1Q2Count}
                  onChange={(e) => setQ1Q2Count(e.target.value)}
                  placeholder="Minimum 2"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Number of Presentations <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min="2"
                  step="1"
                  value={presentationsCount}
                  onChange={(e) => setPresentationsCount(e.target.value)}
                  placeholder="Minimum 2"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
              </div>
            </div>
          )}

          {!isPhdAwarded && (
            <>
              {!isBookChapter && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    {category === 'E'
                      ? 'Description'
                      : isPatent
                      ? 'Particulars (Patent No. etc.)'
                      : isConsultancy
                      ? 'Particulars of Consultancy'
                      : isVacancyEntry
                      ? 'Any Particulars on Guideship'
                      : isResearchInfra
                      ? 'Particulars like infrastructure details'
                      : isBestPaperAward
                      ? 'Particulars of Award'
                      : isMoocNptel ||
                        isEventOrganized ||
                        isScholarTravelGrant ||
                        isPaperPresentation ||
                        isActiveParticipation ||
                        isHighImpactPreSub
                      ? 'Particulars'
                      : 'Particulars (Journal / Agency / Patent No.)'}
                  </label>
                  <input
                    type="text"
                    value={detailNote}
                    onChange={(e) => setDetailNote(e.target.value)}
                    placeholder={
                      category === 'E'
                        ? 'Describe award, editorial journal, or international collaboration'
                        : isPatent
                        ? 'Patent number, jurisdiction, or filing reference'
                        : isConsultancy
                        ? 'Scope, deliverables, or project reference'
                        : isVacancyEntry
                        ? 'Optional guideship university / approval particulars'
                        : isResearchInfra
                        ? 'Equipment, lab setup, or facility details'
                        : isMoocNptel
                        ? 'Course duration, credits, or enrollment details'
                        : isEventOrganized
                        ? 'Participant count, speakers, or sponsor details'
                        : isScholarTravelGrant
                        ? 'Grant amount, sanction letter no., or travel location'
                        : isPaperPresentation
                        ? 'Title of paper presented or session details'
                        : isActiveParticipation
                        ? 'Department / R&D Cell event details or participation summary'
                        : isBestPaperAward
                        ? 'Paper title, conference / journal name, or award citation'
                        : isHighImpactPreSub
                        ? 'Registration year, pre-submission date, or publication references'
                        : 'Optional identifying details'
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  />
                </div>
              )}

              {/* Evidence Files */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    Evidence Files (PDF / JPG / PNG · max {maxFileSizeMb} MB)
                  </span>
                  <div className="flex items-center gap-2.5">
                    {autoSavedNotice && (
                      <span className="text-[11px] text-emerald-700">
                        Evidence auto-saved
                      </span>
                    )}
                    <span className="tabular-nums text-slate-500">
                      {files.length} / {maxFiles}
                    </span>
                  </div>
                </div>

                {!isDriveUploadConfigured && (
                  <p className="text-[11px] text-amber-800">
                    <code className="font-mono">VITE_DRIVE_UPLOAD_URL</code> is not
                    configured—use External Hyperlinks below if needed.
                  </p>
                )}

                <label
                  className={`flex items-center justify-center gap-2 rounded-md border border-dashed px-4 py-3 text-xs transition ${
                    files.length >= maxFiles || uploadingFiles
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                      : 'cursor-pointer border-slate-300 bg-[#FAFAFA] text-slate-700 hover:border-navy-800'
                  }`}
                >
                  {uploadingFiles ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-navy-800" />
                      <span>{uploadStatusText || 'Uploading…'}</span>
                    </>
                  ) : (
                    <>
                      <FileUp className="h-4 w-4 text-slate-500" />
                      <span>
                        {files.length >= maxFiles
                          ? 'File limit reached'
                          : 'Select files to upload to Google Drive'}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    disabled={files.length >= maxFiles || uploadingFiles}
                    onChange={handleFileSelect}
                    className="sr-only"
                  />
                </label>

                {files.length > 0 && (
                  <ul className="divide-y divide-slate-200 rounded-md border border-slate-200">
                    {files.map((file, idx) => (
                      <li
                        key={`${file.fileId || file.name}-${idx}`}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate text-slate-800">{file.name}</span>
                          {file.previewUrl && (
                            <a
                              href={file.previewUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 text-navy-800 hover:underline"
                            >
                              Preview <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(idx)}
                          className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                          aria-label={`Remove ${file.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* External Hyperlinks */}
              <div className="border-t border-slate-200 pt-4 space-y-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  External Hyperlinks (DOI / Journal URL / Drive Link)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://doi.org/..."
                    className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newLinkLabel}
                    onChange={(e) => setNewLinkLabel(e.target.value)}
                    placeholder="Label (optional)"
                    className="w-32 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddLink}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                {links.length > 0 && (
                  <ul className="divide-y divide-slate-200 rounded-md border border-slate-200">
                    {links.map((item, idx) => (
                      <li
                        key={`${item.url}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex min-w-0 items-center gap-1.5 text-navy-800 hover:underline"
                        >
                          <Link2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.label || item.url}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleRemoveLink(idx)}
                          className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                          aria-label="Remove hyperlink"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  EXAT Reference URL <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  type="url"
                  value={exatUrl}
                  onChange={(e) => setExatUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                />
              </div>
            </>
          )}

          <div className="sticky bottom-0 -mx-6 -mb-5 flex items-center justify-end border-t border-slate-200 bg-white px-6 py-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={uploadingFiles}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingFiles}
                className="rounded-md bg-navy-800 px-4 py-2 text-xs font-medium text-white hover:bg-navy-900 disabled:opacity-60 cursor-pointer"
              >
                {initialEntry ? 'Update Entry' : 'Save Entry'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
