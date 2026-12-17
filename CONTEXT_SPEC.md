# Santhome Research Awards Portal — Specification & Architecture (2025–2026)

## 1. Overview
A web application for **St. Thomas College (Autonomous), Thrissur** to manage annual research awards:
- **Faculty Track (Unified):** A single submission per faculty member automatically qualifies for both **Best Research Faculty (Department)** and **Best Research Faculty (College)** (highest Verified RPI across all departments).
- **Scholar Track:** One submission per research scholar for **Best Research Scholar (Department)**.
- **Public Leaderboard:** Read-only rankings (Department-wise and College-wide), automatically tie-broken by Verified Category A score.

## 2. Tech Stack
- **Frontend:** React (Vite) + Tailwind CSS + Lucide Icons
- **Auth & Database:** Supabase (PostgreSQL + Supabase Auth with Google Sign-In)
- **File Storage:** Google Drive (via a Google Apps Script Web App bridge that creates structured folders `Root / Department / Track_ApplicantName/` and returns `fileId` and preview URL)
- **Hosting:** Vercel

## 3. Authentication & Role Routing
- Primary login: **Google Sign-In** (one-click via Supabase Auth). Optional Email/Password fallback.
- Roles stored in `user_roles` table:
  - `admin`: First seeded account manually in DB. Full access to Admin Panel, Reviewer Dashboard, and Leaderboard. Can add/remove reviewers and edit settings.
  - `reviewer`: Email pre-added by `admin` with `assigned_department` (`ALL` for committee/principal, or specific department name for HOD).
  - `applicant`: Default role for **any signed-in user** whose email is not listed in `admin` or `reviewer`.
- Upon login, automatically redirect:
  - `admin` -> `/admin`
  - `reviewer` -> `/review`
  - `applicant` -> `/apply`

## 4. Dynamic App Settings (`award_settings` table)
Editable from Admin Panel (no code changes needed):
- `submissions_open` (boolean, default `true`)
- `leaderboard_public` (boolean, default `false`)
- `assessment_start` (default `2025-12-01`)
- `assessment_end` (default `2026-11-30`)
- `min_rpi_dept_faculty` (default `80`)
- `min_rpi_college_faculty` (default `80` — editable later to `400` if desired)
- `min_rpi_dept_scholar` (default `40`)
- `exclude_previous_college_winners` (boolean, default `true`)
- `max_files_per_achievement` (integer, default `4`)
- `max_file_size_mb` (integer, default `8`)

## 5. Exact RPI Scoring Formula & Weights
`RPI = (0.30 * A) + (0.25 * B) + (0.15 * C) + (0.10 * D*) + (0.10 * E) + (0.10 * F) + (0.10 * G*)`
- Rounded to **2 decimal places**. Not a percentage; no upper cap.
- `D` applies to **Faculty only**. `G` applies to **Scholar only**.
- Each category total is the sum of raw points in that category; weight is applied once to the category sum.
- **Tie-breaker:** Higher Verified Category A score (raw or weighted — proportional since weight is 0.30).

### Scoring Lookup Table
#### A. Publications (30%) — Both Faculty & Scholar
*(P1 = First/Corresponding author; P2 = Co-author; Book chapters equal for all authors)*
- `Q1_JOURNAL`: P1 = 100 | P2 = 50
- `Q2_JOURNAL`: P1 = 70 | P2 = 35
- `Q3_JOURNAL`: P1 = 50 | P2 = 25
- `Q4_JOURNAL`: P1 = 20 | P2 = 10
- `INTL_CONF`: P1 = 20 | P2 = 10
- `NATL_CONF`: P1 = 10 | P2 = 5
- `INTL_BOOK`: P1 = 100 | P2 = 50
- `NATL_BOOK`: P1 = 50 | P2 = 25
- `INTL_CHAPTER`: Any author = 20
- `NATL_CHAPTER`: Any author = 10

#### B. Research Projects & CSR Funding (25%) — Both (Travel Grant = Faculty only)
*(Annualized funding = `sanctioned_amount / duration_years`. Do not claim submission & sanction for same proposal in same period.)*
- `MEGA_PROJECT` (> ₹10L/yr): PI = 200 | Co-PI = 100
- `MAJOR_PROJECT` (> ₹5L to ₹10L/yr): PI = 100 | Co-PI = 50
- `MINOR_PROJECT` (₹1L to ₹5L/yr inclusive): PI = 50 | Co-PI = 25
- `MICRO_PROJECT` (< ₹1L/yr): PI = 25 | Co-PI = 12
- `EXT_TRAVEL_GRANT_FAC` (Faculty only): PI/Recipient = 40
- `PROJECT_SUBMISSION`: PI = 10 | Co-PI = 5

#### C. Innovation & Knowledge Transfer (15%) — Both
- `GRANTED_PATENT`: 250 *(highest stage only)*
- `FILED_PATENT`: 50
- `CONSULTANCY`: `FLOOR(amount_received / 5000) * 5` *(5 pts per completed ₹5,000)*
- `TECH_TRANSFER`: 150

#### D. Research Guidance & Capacity (10%) — Faculty Only
- `PHD_AWARDED`: 150
- `PHD_VACANCY_100`: 10
- `PHD_VACANCY_50_TO_99`: 5
- `PHD_VACANCY_BELOW_50`: 2

#### E. Influence & Prestige (10%) — Both (different points)
- `AWARD_STATE`: Faculty = 100 | Scholar = 50
- `AWARD_NATIONAL`: Faculty = 150 | Scholar = 75
- `AWARD_INTERNATIONAL`: Faculty = 200 | Scholar = 100
- `EDITORIAL_REVIEWER`: Faculty = 60 | Scholar = 30 *(per journal per annual period)*
- `INTL_COLLABORATION`: Faculty = 50 | Scholar = 25

#### F. Ecosystem Development & Mentorship (10%) — Both (MOOC & Infra = Faculty only)
- `MOOC_NPTEL`: Faculty = 80 | Scholar = N/A
- `RESEARCH_INFRA_20L`: Faculty = 100 | Scholar = N/A
- `EVENT_ORGANIZED`: Faculty = 30 | Scholar = 15

#### G. Scholar-Specific Achievements (10%) — Scholar Only
- `SCHOLAR_TRAVEL_GRANT`: 30
- `NATL_PAPER_PRESENTATION`: 10
- `INTL_PAPER_PRESENTATION`: 20
- `ACTIVE_PARTICIPATION`: 50 *(once per annual period)*
- `BEST_PAPER_AWARD`: 40
- `HIGH_IMPACT_PRESUBMISSION`: 100 *(once; >=2 Q1/Q2 + >=2 presentations within 5 yrs)*

## 6. Evidence & Upload Rules
- `exat_url` is **optional** (reference text field only).
- Primary evidence = **multiple uploaded files** (PDF/JPG/PNG) AND/OR **external hyperlinks** (DOI, journal page, Drive link).
- Enforced dynamically from `award_settings`: max `max_files_per_achievement` (default `4`) files per achievement, max `max_file_size_mb` (default `8`) MB per file.
- Show helper tooltips for overlap rules (no duplicate Scopus/WoS, no patent Filed+Granted double claim, no project submission+sanction double claim).

## 7. Pages & Workflows
1. **`/` (Landing & Public Leaderboard link):** College header, "Apply / Sign In with Google", and "View Leaderboard".
2. **`/apply` (Applicant Portal — 3-step stepper with Draft auto-save):**
   - Step 1: Track selection (`Faculty` or `Scholar`) + conditional particulars.
   - Step 2: Category tabs (`A–F` for Faculty, `A–C, E–G` for Scholar). Each subcategory shows current entry count and **"+ Add Entry"** drawer with smart calculators (annualized project funding, consultancy floor slab), multi-file upload, hyperlink inputs, and optional EXAT ref.
   - Step 3: Consolidated RPI summary table + evidence list + Declaration checkbox + **Submit Application** (locks editing).
   - Sticky bottom/side bar showing live **Claimed RPI**.
3. **`/review` (Reviewer Split-Screen Dashboard):**
   - Tabs: **Pending Reviews** and **Completed Reviews**.
   - Filters: Department (locked for dept HODs, `All` for committee/admin), Track, Search.
   - Split-screen review workspace:
     - Left pane: Embedded Google Drive PDF/image preview (`https://drive.google.com/file/d/{fileId}/preview`) + switcher for multiple files & clickable hyperlinks + optional EXAT link.
     - Right pane: Achievement list grouped by category. Per item buttons: **Verify** (accepts claimed pts), **Edit Points** (override + mandatory reason), **Reject / Duplicate** (0 pts + mandatory reason).
     - Bottom bar: **Mark Review Complete** (saves reviewer email, timestamp, finalized Verified RPI).
4. **`/leaderboard` (Public Leaderboard):**
   - Visible publicly when `leaderboard_public = true` (always visible to Admin/Reviewer).
   - 3 tabs: **College Best Faculty**, **Dept Best Faculty**, **Dept Best Scholar**.
   - Auto-sorted by Verified RPI descending, tie-broken by Verified Category A descending.
5. **`/admin` (Admin Panel):**
   - Edit `award_settings` (benchmarks, dates, upload caps, toggles for submissions & public leaderboard).
   - Manage `user_roles` (add/remove reviewers by email and assign department or `ALL`).
   - Overview stats + **Export CSV** (all applicants & category scores) + **Printable Sign-Off Sheet**.