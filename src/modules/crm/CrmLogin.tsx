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
import { AarambikaMonogram } from './crmUi';
import styles from './Crm.module.css';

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
    <div className={styles.loginPage}>
      <section className={styles.loginVisual} aria-label="About Aarambika CRM">
        <div className={styles.loginVisualInner}>
          <a className={styles.loginBrand} href="/" aria-label="Aarambika website">
            <span className={styles.brandIconWrap}>
              <AarambikaMonogram className={styles.loginMonogram} />
            </span>
            <span className={styles.brandWordmark}>
              <strong>Aarambika</strong>
              <small>Convention Hall CRM</small>
            </span>
          </a>

          <div className={styles.loginVisualCopy}>
            <p className={styles.loginKicker}>Venue operations</p>
            <h1 className={styles.loginHeadline}>
              Every celebration,<br /><em>thoughtfully run.</em>
            </h1>
            <p className={styles.loginLead}>
              One clean workspace for halls, event types, bookings, enquiries and reports — built for the Aarambika team.
            </p>
          </div>

          <ul className={styles.loginHighlights}>
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className={styles.loginHighlight}>
                <span className={styles.loginHighlightIcon}><Icon size={17} strokeWidth={1.8} /></span>
                <span>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </span>
              </li>
            ))}
          </ul>

          <div className={styles.loginShowcaseArt} aria-hidden="true">
            <img src="/images/crm/venue-overview-iso.webp" alt="" />
          </div>

          <div className={styles.loginVisualFoot}>
            <span>Bengaluru, Karnataka</span>
            <a href="/">Back to website <ArrowRight size={13} /></a>
          </div>
        </div>
      </section>

      <main className={styles.loginPanel}>
        <div className={styles.loginCard}>
          <p className={styles.loginEyebrow}>{mode === 'login' ? 'CRM Workspace' : 'Account Recovery'}</p>
          <h2 className={styles.loginTitle}>{mode === 'login' ? 'Sign in' : 'Reset password'}</h2>
          <p className={styles.loginSubtitle}>
            {mode === 'login'
              ? 'Use your panel credentials to manage Aarambika Convention Hall.'
              : 'Enter your username and registered email to receive reset instructions.'}
          </p>

          {error && (
            <div className={styles.loginError} role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {resetMessage && mode === 'forgot' && (
            <div className={styles.loginSuccess} role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{resetMessage}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form className={styles.loginForm} onSubmit={handleLogin} noValidate>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Username</span>
                <span className={styles.inputWrap}>
                  <User size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    className={styles.input}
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

              <label className={styles.field}>
                <span className={styles.fieldLabelRow}>
                  <span className={styles.fieldLabel}>Password</span>
                  <button
                    type="button"
                    className={styles.forgotLink}
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setResetMessage('');
                    }}
                  >
                    Forgot password?
                  </button>
                </span>
                <span className={clsx(styles.inputWrap, styles.inputWrapPassword)}>
                  <Lock size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    className={styles.input}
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
                    className={styles.loginPasswordToggle}
                    onClick={() => setShowPassword(value => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>

              <button type="submit" className={styles.loginSubmit} disabled={busy}>
                {busy ? <Loader2 size={17} className={styles.spin} aria-hidden="true" /> : null}
                <span>{busy ? 'Signing in…' : 'Sign in to workspace'}</span>
                {!busy && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </form>
          ) : (
            <form className={styles.loginForm} onSubmit={handleReset} noValidate>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Username</span>
                <span className={styles.inputWrap}>
                  <User size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    className={styles.input}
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

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Email address</span>
                <span className={styles.inputWrap}>
                  <Mail size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    className={styles.input}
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

              <button type="submit" className={styles.loginSubmit} disabled={busy}>
                {busy ? <Loader2 size={17} className={styles.spin} aria-hidden="true" /> : null}
                <span>{busy ? 'Sending…' : 'Send reset instructions'}</span>
                {!busy && <ArrowRight size={16} aria-hidden="true" />}
              </button>

              <button
                type="button"
                className={styles.backToLogin}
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

          <p className={styles.loginHelp}>
            Need panel access? Contact your Aarambika venue administrator.
          </p>
        </div>

        <p className={styles.loginFooter}>
          <span>© {CURRENT_YEAR} Aarambika</span>
          <span aria-hidden="true">•</span>
          <a href="/">View public website</a>
        </p>
      </main>
    </div>
  );
}
