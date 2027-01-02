import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  User,
} from 'lucide-react';
import clsx from 'clsx';
import { loginCrm, sendPasswordReset, type CrmUser } from './crmApi';
import { errorMessage } from './crmUtils';
import { AarambikaMonogram, tw } from './crmUi';

const HIGHLIGHTS = [
  { icon: CalendarDays, title: 'Live calendar & bookings', text: 'Confirmed events, pending holds and hall schedules in one calm view.' },
  { icon: Layers, title: 'Events & venue areas', text: 'Manage spaces, occasions and photo galleries effortlessly.' },
  { icon: MessageSquare, title: 'Enquiries to reservations', text: 'Review website enquiries and convert them into bookings in one click.' },
];

const CURRENT_YEAR = new Date().getFullYear();

export default function CrmLogin({ onLoggedIn }: { onLoggedIn: (result: { token: string; user: CrmUser }) => void }) {
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!username.trim() || !password.trim()) {
      setError('Enter your username and password to continue.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await loginCrm(username, password);
      onLoggedIn(result);
    } catch (err) {
      setError(errorMessage(err, 'We could not sign you in. Please check your credentials and try again.'));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!username.trim() || !resetEmail.trim()) {
      setError('Enter both your username and registered email address.');
      return;
    }
    setError('');
    setResetMessage('');
    setBusy(true);
    try {
      const message = await sendPasswordReset(username, resetEmail);
      setResetMessage(message);
    } catch (err) {
      setError(errorMessage(err, 'Unable to send password reset instructions right now.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="crm-scope grid min-h-screen grid-cols-1 bg-crm-bg font-crm-sans text-[14px] leading-normal text-crm-ink antialiased lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <section className="flex bg-crm-sidebar text-[#f4f1ea]" aria-label="About Aarambika CRM">
        <div className="mx-auto flex w-full max-w-[620px] flex-col gap-4.5 p-[clamp(28px,4.5vw,52px)]">
          <a className="inline-flex w-fit items-center gap-2.5 text-inherit no-underline" href="/" aria-label="Aarambika website">
            <span className={tw.brandIconWrap}>
              <AarambikaMonogram className="h-6 w-[26px]" />
            </span>
            <span className={tw.brandWordmark}>
              <strong className={tw.brandName}>Aarambika</strong>
              <small className={tw.brandTag}>Convention Hall CRM</small>
            </span>
          </a>

          <div className="mt-4.5">
            <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#dfc07c]">Venue operations</p>
            <h1 className="m-0 font-crm-serif text-[clamp(2.4rem,4.2vw,3.8rem)] font-medium leading-[1.02] text-white">
              Every celebration,<br /><em className="font-normal text-[#e8c982]">thoughtfully run.</em>
            </h1>
            <p className="mt-3 max-w-[44ch] text-[13.5px] leading-[1.65] text-[#f4f1ea]/80">
              One clean workspace for halls, event types, bookings, enquiries and reports — built for the Aarambika team.
            </p>
          </div>

          <ul className="mt-1.5 hidden list-none gap-2.5 p-0 lg:grid">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-2.5">
                <span className="grid h-8 w-8 flex-none place-items-center rounded-[9px] border border-crm-gold-line/30 bg-white/[0.06] text-[#e8c982]">
                  <Icon size={17} strokeWidth={1.8} />
                </span>
                <span>
                  <strong className="block text-[13px] text-white">{title}</strong>
                  <small className="text-xs text-[#f4f1ea]/70">{text}</small>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-auto hidden justify-center py-2 lg:flex" aria-hidden="true">
            <img src="/images/crm/venue-overview-iso.webp" alt="" className="h-auto max-h-[220px] w-full max-w-[400px] object-contain" />
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3.5 text-xs text-[#f4f1ea]/70">
            <span>Bengaluru, Karnataka</span>
            <a href="/" className="inline-flex items-center gap-1 font-semibold text-[#e8c982] hover:underline">
              Back to website <ArrowRight size={13} />
            </a>
          </div>
        </div>
      </section>

      <main className="flex flex-col items-center justify-center gap-5 p-[clamp(24px,5vw,56px)]">
        <div className="w-full max-w-[420px] rounded-[18px] border border-crm-line bg-crm-surface p-[clamp(26px,3vw,36px)] shadow-crm">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-crm-gold-ink">{mode === 'login' ? 'CRM Workspace' : 'Account Recovery'}</p>
          <h2 className="m-0 font-crm-serif text-[2.1rem] font-bold text-crm-forest-deep">{mode === 'login' ? 'Sign in' : 'Reset password'}</h2>
          <p className="mt-1.5 text-[13px] text-crm-muted">
            {mode === 'login'
              ? 'Use your panel credentials to manage Aarambika Convention Hall.'
              : 'Enter your username and registered email to receive reset instructions.'}
          </p>

          {error && (
            <div className="mt-3.5 flex items-start gap-2 rounded-[9px] border border-[#edc6bb] bg-[#fbeee9] px-3 py-2.5 text-[12.5px] text-[#8f3a29]" role="alert">
              <AlertCircle size={17} className="flex-none" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {resetMessage && mode === 'forgot' && (
            <div className="mt-3.5 flex items-start gap-2 rounded-[9px] border border-[#c0dac3] bg-[#ebf5ec] px-3 py-2.5 text-[12.5px] text-[#215735]" role="status">
              <CheckCircle2 size={17} className="flex-none" aria-hidden="true" />
              <span>{resetMessage}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form className="mt-4.5 grid gap-3.5" onSubmit={handleLogin} noValidate>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Username</span>
                <span className="relative block">
                  <User size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted" aria-hidden="true" />
                  <input
                    className={clsx(tw.input, 'pl-9.5')}
                    type="text"
                    name="username"
                    value={username}
                    onChange={event => setUsername(event.target.value)}
                    placeholder="Enter your username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={busy}
                    autoFocus
                  />
                </span>
              </label>

              <label className={tw.field}>
                <span className={tw.fieldLabelRow}>
                  <span className={tw.fieldLabel}>Password</span>
                  <button
                    type="button"
                    className="text-[11.5px] font-bold text-crm-gold-ink hover:underline"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setResetMessage('');
                    }}
                  >
                    Forgot password?
                  </button>
                </span>
                <span className="relative block">
                  <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted" aria-hidden="true" />
                  <input
                    className={clsx(tw.input, 'pl-9.5 pr-10.5')}
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-crm-muted hover:bg-crm-bg"
                    onClick={() => setShowPassword(value => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>

              <button
                type="submit"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-crm-forest font-crm-sans text-[13.5px] font-semibold text-white transition hover:bg-[#1c5337] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={busy}
              >
                {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}
                <span>{busy ? 'Signing in…' : 'Sign in to workspace'}</span>
                {!busy && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </form>
          ) : (
            <form className="mt-4.5 grid gap-3.5" onSubmit={handleReset} noValidate>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Username</span>
                <span className="relative block">
                  <User size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted" aria-hidden="true" />
                  <input
                    className={clsx(tw.input, 'pl-9.5')}
                    type="text"
                    name="reset-username"
                    value={username}
                    onChange={event => setUsername(event.target.value)}
                    placeholder="Your panel username"
                    autoCapitalize="none"
                    disabled={busy}
                    autoFocus
                  />
                </span>
              </label>

              <label className={tw.field}>
                <span className={tw.fieldLabel}>Email address</span>
                <span className="relative block">
                  <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted" aria-hidden="true" />
                  <input
                    className={clsx(tw.input, 'pl-9.5')}
                    type="email"
                    name="reset-email"
                    value={resetEmail}
                    onChange={event => setResetEmail(event.target.value)}
                    placeholder="admin@aarambika.com"
                    autoComplete="email"
                    disabled={busy}
                  />
                </span>
              </label>

              <button
                type="submit"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-crm-forest font-crm-sans text-[13.5px] font-semibold text-white transition hover:bg-[#1c5337] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={busy}
              >
                {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}
                <span>{busy ? 'Sending…' : 'Send reset instructions'}</span>
                {!busy && <ArrowRight size={16} aria-hidden="true" />}
              </button>

              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 text-[12.5px] font-bold text-crm-forest hover:underline"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setResetMessage('');
                }}
              >
                <ArrowLeft size={14} aria-hidden="true" /> Back to sign in
              </button>
            </form>
          )}

          <p className="mt-4 border-t border-crm-line pt-3.5 text-xs text-crm-soft">
            Need panel access? Contact your Aarambika venue administrator.
          </p>
        </div>

        <p className="m-0 flex items-center gap-2 text-xs text-crm-muted">
          <span>© {CURRENT_YEAR} Aarambika</span>
          <span aria-hidden="true">•</span>
          <a href="/" className="font-semibold text-crm-forest hover:underline">View public website</a>
        </p>
      </main>
    </div>
  );
}
