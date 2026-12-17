import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import CollegeCrest from '../components/CollegeCrest';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F172A]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <CollegeCrest className="h-8 w-8 shrink-0" />
            <span className="truncate text-sm font-semibold text-slate-900">
              Santhome Research Awards 2025–2026
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <article className="rounded-lg border border-slate-200 bg-white p-6 sm:p-10 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              St. Thomas College (Autonomous), Thrissur
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">
              Privacy Policy
            </h1>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-sm font-semibold text-slate-900">
              1. Information Collected
            </h2>
            <p>
              The Santhome Research Awards Portal (St. Thomas College (Autonomous),
              Thrissur) collects only basic Google account details (name and email
              address) solely for authentication, role-based access, and research
              award application review.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-sm font-semibold text-slate-900">
              2. Storage &amp; Evaluation
            </h2>
            <p>
              Submitted research achievements, EXAT references, and uploaded
              supporting documents are stored securely for evaluation by authorized
              departmental heads, the Research Awards Committee, and the Principal,
              and are never sold or shared with third-party advertisers.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-sm font-semibold text-slate-900">3. Contact</h2>
            <p>
              For privacy inquiries, contact{' '}
              <a
                href="mailto:dorstc6@gmail.com"
                className="font-medium text-navy-800 hover:underline"
              >
                dorstc6@gmail.com
              </a>
              .
            </p>
          </section>
        </article>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 text-xs text-slate-500 sm:px-6">
          <p>&copy; 2025–2026 St. Thomas College (Autonomous), Thrissur</p>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-slate-900 hover:underline">
              Home
            </Link>
            <Link to="/terms" className="hover:text-slate-900 hover:underline">
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
