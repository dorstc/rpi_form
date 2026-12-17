import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Scale } from 'lucide-react';
import CollegeCrest from '../components/CollegeCrest';

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f4] text-slate-900">
      <div className="h-1.5 w-full bg-gradient-to-r from-maroon-950 via-maroon-800 to-gold-500" />

      <header className="border-b border-stone-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <CollegeCrest className="h-11 w-11 shrink-0 shadow-2xs" />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold uppercase tracking-[0.15em] text-gold-600">
                St. Thomas College (Autonomous), Thrissur
              </p>
              <p className="truncate font-serif text-lg font-bold text-maroon-950 sm:text-xl">
                Santhome Research Awards 2025–2026
              </p>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-stone-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <article className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs sm:p-10 space-y-6">
          <div className="border-b border-stone-200 pb-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-xs font-semibold text-maroon-900">
              <Scale className="h-3.5 w-3.5" />
              Portal Usage Guidelines
            </span>
            <h1 className="mt-3 font-serif text-3xl font-bold text-slate-900 sm:text-4xl">
              Terms of Service
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Santhome Research Awards Portal &bull; St. Thomas College (Autonomous),
              Thrissur
            </p>
          </div>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="font-serif text-xl font-bold text-maroon-950">
              1. Authorized Eligibility
            </h2>
            <p>
              Use of the Santhome Research Awards Portal is limited to bona fide
              faculty members and research scholars of{' '}
              <strong>St. Thomas College (Autonomous), Thrissur</strong>, together
              with authorized reviewers (Heads of Departments, Research Awards
              Committee members, and institutional administrators).
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="font-serif text-xl font-bold text-maroon-950">
              2. Accuracy, Affiliation &amp; Review Authority
            </h2>
            <div className="flex items-start gap-3 rounded-xl border border-stone-200 bg-[#faf8f4] p-4">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-maroon-800" />
              <p>
                All submitted claims must be accurate, college-affiliated, within the
                notified assessment period, and supported by verifiable evidence. All
                submissions are subject to verification, point override, or rejection
                (for duplicates or unverifiable claims) by the Research Awards
                Committee, whose verified Research Performance Index (RPI) decision is
                final.
              </p>
            </div>
          </section>
        </article>
      </main>

      <footer className="border-t border-stone-200/80 bg-white/70 py-5">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>&copy; 2025–2026 St. Thomas College (Autonomous), Thrissur.</p>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-maroon-800 hover:underline">
              Portal Home
            </Link>
            <Link to="/privacy" className="hover:text-maroon-800 hover:underline">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
