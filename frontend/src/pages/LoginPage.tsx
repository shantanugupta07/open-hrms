import { FormEvent, useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { extractErrorMessage } from '../lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Admin', role: 'Executive', email: 'admin@openorg.com', pass: 'Admin@123' },
  { label: 'HR Lead', role: 'People Ops', email: 'hr@openorg.com', pass: 'Hr@123456' },
  { label: 'Manager', role: 'Engineering', email: 'manager@openorg.com', pass: 'Manager@123' },
  { label: 'Employee', role: 'Platform', email: 'alice@openorg.com', pass: 'Employee@123' },
];

const HIGHLIGHTS = [
  {
    num: '01',
    title: 'People & Org Architecture',
    desc: 'Directory, reporting trees, and immutable promotion history in one calm ledger.',
  },
  {
    num: '02',
    title: 'Live Shift, Leave & Timesheets',
    desc: 'One-click workday clock-in, visual calendars, and frictionless approvals.',
  },
  {
    num: '03',
    title: 'Client Billing & Payroll',
    desc: 'Automated invoicing from approved hours, utilization metrics, and payslips.',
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
    <div className="relative grid min-h-screen bg-[#F5F2EB] lg:grid-cols-12 dark:bg-[#12110F]">
      {/* Left Editorial Atelier Panel (Desktop) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#15362C] p-12 text-[#F5F2EB] lg:col-span-6 lg:flex xl:col-span-7">
        {/* Subtle architectural dot-grid & warm ambient glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(232, 184, 125, 0.45) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-[#C45D3E]/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-20 h-80 w-80 rounded-full bg-[#4E9F80]/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="h-10 w-10 ring-white/15" />
          <div>
            <div className="font-editorial text-lg font-semibold tracking-tight text-[#FDFCF9]">
              OpenOrg
            </div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#A7C4B8]">
              Workforce &amp; Billing Atelier
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F5F2EB]/15 bg-[#F5F2EB]/8 px-3.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[#E8B87D]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8B87D]" />
            Self-Hosted People Operations
          </div>

          <h2 className="font-editorial text-4xl font-medium leading-[1.12] tracking-tight text-[#FDFCF9] xl:text-5xl">
            Run your entire organization from one{' '}
            <span className="italic text-[#E8B87D]">calm</span> workspace.
          </h2>

          <div className="divide-y divide-[#F5F2EB]/12 border-y border-[#F5F2EB]/12">
            {HIGHLIGHTS.map((item) => (
              <div key={item.num} className="flex items-start gap-5 py-4">
                <span className="font-mono text-xs font-medium text-[#E8B87D] pt-0.5">
                  {item.num}
                </span>
                <div>
                  <div className="text-sm font-semibold text-[#FDFCF9]">{item.title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#B6CEC4]">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between font-mono text-[11px] text-[#8FB0A2]">
          <span>OpenOrg HRMS · Modular Monolith</span>
          <span>v1.0 · Local Workspace</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="relative flex items-center justify-center p-6 sm:p-10 lg:col-span-6 xl:col-span-5">
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="absolute right-6 top-6 z-10 inline-flex items-center gap-1.5 rounded-full border border-[#E2DAC8] bg-[#FDFCF9] px-3.5 py-1.5 text-xs font-medium text-[#464038] shadow-xs transition hover:border-[#C7BFA9] dark:border-[#2E2A24] dark:bg-[#1B1916] dark:text-[#CFC6B8]"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-[#E8B87D]" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#1B4D3E]" />
              <span>Dark</span>
            </>
          )}
        </button>

        <div className="animate-scale-in relative z-10 w-full max-w-md rounded-3xl border border-[#E2DAC8] bg-[#FDFCF9] p-8 shadow-[0_8px_30px_rgba(26,24,21,0.05)] sm:p-9 dark:border-[#2E2A24] dark:bg-[#1B1916]">
          <div className="mb-7">
            <div className="mb-4 flex items-center gap-2.5 lg:hidden">
              <BrandMark className="h-9 w-9" />
              <span className="font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                OpenOrg
              </span>
            </div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-[#8B8275]">
              Workspace Sign-In
            </div>
            <h1 className="mt-1 font-editorial text-3xl font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
              Welcome back
            </h1>
            <p className="mt-1 text-sm text-[#665F55] dark:text-[#9A9184]">
              Enter your credentials to open your team ledger.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-[#C45D3E]/30 bg-[#C45D3E]/10 px-3.5 py-2.5 text-sm text-[#A84A2E] dark:text-[#F29B8E]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-wider text-[#5E584F] dark:text-[#ACA396]">
                Work Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC0] bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#1A1815] transition focus:border-[#1B4D3E] focus:bg-[#FDFCF9] focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/15 dark:border-[#36312A] dark:bg-[#141210] dark:text-[#F4EFE6] dark:focus:border-[#4E9F80]"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-wider text-[#5E584F] dark:text-[#ACA396]">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC0] bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#1A1815] transition focus:border-[#1B4D3E] focus:bg-[#FDFCF9] focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/15 dark:border-[#36312A] dark:bg-[#141210] dark:text-[#F4EFE6] dark:focus:border-[#4E9F80]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1B4D3E] px-5 py-3 text-sm font-semibold text-[#FDFCF9] shadow-xs transition hover:bg-[#13382D] disabled:opacity-60 dark:bg-[#2C6E58] dark:hover:bg-[#235947]"
            >
              <span>{submitting ? 'Signing in…' : 'Enter Workspace'}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-7 border-t border-[#EFE9DC] pt-5 dark:border-[#28241F]">
            <p className="mb-3 font-mono text-[10px] font-medium uppercase tracking-widest text-[#8B8275]">
              Quick-Fill Demo Personas
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                    }}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      selected
                        ? 'border-[#1B4D3E] bg-[#E7F0EC]/70 dark:border-[#4E9F80] dark:bg-[#1E3B30]/70'
                        : 'border-[#E5DEC9] bg-[#F7F4EE] hover:border-[#C7BFA9] dark:border-[#2E2A24] dark:bg-[#151311] dark:hover:border-[#423C34]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                        {acc.label}
                      </span>
                      <span className="font-mono text-[9px] uppercase text-[#7A7267]">
                        {acc.role}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-[#7A7267]">
                      {acc.email}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
