import { FormEvent, useState } from 'react';
import { CheckCircle2, Moon, ShieldCheck, Sparkles, Sun, Users } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { extractErrorMessage } from '../lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@openorg.com', pass: 'Admin@123' },
  { label: 'HR', email: 'hr@openorg.com', pass: 'Hr@123456' },
  { label: 'Manager', email: 'manager@openorg.com', pass: 'Manager@123' },
  { label: 'Employee', email: 'alice@openorg.com', pass: 'Employee@123' },
];

const HIGHLIGHTS = [
  {
    icon: Users,
    title: 'People & Org Hierarchy',
    desc: 'Directory, reporting trees, and promotion history in one place.',
  },
  {
    icon: CheckCircle2,
    title: 'Attendance, Leave & Timesheets',
    desc: 'One-click shift clock-in, visual calendars, and instant approvals.',
  },
  {
    icon: ShieldCheck,
    title: 'Billing & Automated Payroll',
    desc: 'Client invoicing, utilization analytics, and printable payslips.',
  },
];

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@openorg.com');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      {/* Left Branded Visual Hero (Desktop) */}
      <div
        className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 bg-cover bg-center p-10 text-white lg:flex"
        style={{ backgroundImage: "url('/login-bg.png')" }}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-slate-950/90 via-indigo-950/65 to-slate-900/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 font-display text-sm font-extrabold text-white ring-1 ring-white/25 backdrop-blur-md">
            OO
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-tight">OpenOrg HRMS</div>
            <div className="text-xs text-indigo-200/90">Workforce, Time &amp; Billing Suite</div>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Modern People Operations Platform
          </div>
          <h2 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-white">
            Run your entire organization from one calm workspace.
          </h2>
          <div className="space-y-3 pt-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-white/10 bg-slate-950/40 p-3.5 backdrop-blur-md"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/25 text-indigo-200">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <div className="text-xs text-slate-300">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-300/80">
          OpenOrg HRMS · Modular Enterprise Workforce Platform
        </div>
      </div>

      {/* Right Sign-In Panel (with mobile background fallback) */}
      <div
        className="relative flex items-center justify-center bg-slate-50 bg-cover bg-center p-6 lg:bg-none dark:bg-slate-950"
        style={{ backgroundImage: "url('/login-bg.png')" }}
      >
        <div className="pointer-events-none absolute inset-0 bg-slate-950/45 backdrop-blur-[2px] lg:hidden" />

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="absolute right-5 top-5 z-10 inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-md transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-indigo-600" />
              <span>Dark</span>
            </>
          )}
        </button>

        <div className="animate-scale-in relative z-10 w-full max-w-md rounded-2xl border border-slate-200/80 bg-white/95 p-8 shadow-xl backdrop-blur-md lg:border-slate-200 lg:bg-white lg:shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 font-display text-sm font-extrabold text-white shadow-sm">
              OO
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                Welcome back
              </h1>
              <p className="text-xs text-slate-500">Sign in to your OpenOrg HRMS workspace</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Work Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick-fill seeded demo accounts
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-800/70"
                >
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    {acc.label}
                  </div>
                  <div className="truncate text-[11px] text-slate-500">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
