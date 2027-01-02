import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Info,
  Loader2,
  TriangleAlert,
  X,
} from 'lucide-react';

/* -------------------------------------------------------------------------- */
/* Shared Tailwind v4 utility bundles (single source of truth across CRM)      */
/* -------------------------------------------------------------------------- */

export const tw = {
  page: 'flex flex-col gap-5 animate-crm-rise',
  pageHeaderRow: 'flex flex-wrap items-end justify-between gap-4',
  pageHeaderControls: 'flex flex-wrap items-center gap-2',
  pageHeading: 'm-0 font-crm-serif text-[clamp(1.85rem,2.5vw,2.35rem)] font-bold leading-[1.08] tracking-[-0.02em] text-crm-forest-deep',
  pageSubheading: 'mt-1 text-[13px] text-crm-muted',
  card: 'rounded-2xl border border-crm-line bg-crm-surface p-5 shadow-crm',
  cardHead: 'mb-3.5 flex items-start justify-between gap-3',
  cardHeading: 'm-0 font-crm-sans text-[15px] font-bold tracking-[-0.01em] text-crm-forest-deep',
  cardSerifTitleLg: 'm-0 font-crm-serif text-[1.55rem] font-bold text-crm-forest-deep',
  cardSub: 'mt-0.5 text-xs text-crm-muted',
  textLink: 'inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-crm-forest hover:underline',
  softPill: 'inline-flex items-center gap-1 rounded-full bg-crm-bg px-2.5 py-0.5 text-[11px] font-semibold text-crm-ink-soft',
  btnPrimary: 'inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[10px] border-0 bg-crm-forest px-4 font-crm-sans text-[13px] font-semibold text-white transition hover:bg-[#1c5337] disabled:cursor-not-allowed disabled:opacity-45',
  btnGhost: 'inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-crm-line-strong bg-crm-surface px-3.5 font-crm-sans text-[13px] font-semibold text-crm-ink-soft transition hover:bg-crm-bg disabled:cursor-not-allowed disabled:opacity-45',
  btnSoft: 'inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-crm-line-strong bg-crm-bg px-3.5 font-crm-sans text-[13px] font-semibold text-crm-forest-deep transition hover:bg-[#ece4d3] disabled:cursor-not-allowed disabled:opacity-45',
  btnSoftSm: 'inline-flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] border border-crm-line-strong bg-crm-surface px-3 font-crm-sans text-[12.5px] font-semibold text-crm-forest-deep transition hover:bg-crm-bg disabled:cursor-not-allowed disabled:opacity-45',
  btnGoldOutline: 'inline-flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] border border-crm-gold-line bg-[#faf3e4] px-3 font-crm-sans text-[12.5px] font-semibold text-crm-gold-ink transition hover:bg-[#f4e8cd] disabled:cursor-not-allowed disabled:opacity-45',
  btnDanger: 'inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[10px] border-0 bg-crm-danger px-4 font-crm-sans text-[13px] font-semibold text-white transition hover:bg-[#933929] disabled:cursor-not-allowed disabled:opacity-45',
  squareBtn: 'grid h-8 w-8 flex-none place-items-center rounded-lg border border-crm-line-strong bg-crm-surface text-crm-ink-soft transition hover:bg-crm-bg hover:text-crm-forest-deep disabled:cursor-not-allowed disabled:opacity-45',
  squareBtnDanger: 'border-[#e9cbc2] bg-[#fdf2ee] text-crm-danger hover:bg-[#f9e5df] hover:text-crm-danger',
  field: 'flex min-w-0 flex-col gap-1.5',
  fieldFull: 'col-span-full',
  fieldLabel: 'flex items-center gap-1.5 text-xs font-bold text-crm-ink-soft',
  fieldLabelRow: 'flex items-center justify-between gap-2',
  fieldHint: 'm-0 text-[11.5px] text-crm-soft',
  fieldError: 'text-[11.5px] font-semibold text-crm-danger',
  input: 'min-h-[40px] w-full rounded-[9px] border border-crm-line-strong bg-white px-3 py-2 font-crm-sans text-[13px] text-crm-ink focus:border-crm-forest focus:shadow-[0_0_0_3px_rgba(20,63,42,0.1)] focus:outline-none disabled:bg-crm-bg disabled:opacity-70',
  inputSm: 'h-[34px] rounded-lg border border-crm-line-strong bg-white px-2.5 py-1 text-xs font-semibold text-crm-ink focus:border-crm-forest focus:outline-none',
  select: 'crm-select min-h-[40px] w-full rounded-[9px] border border-crm-line-strong bg-white py-2 pl-3 font-crm-sans text-[13px] text-crm-ink focus:border-crm-forest focus:shadow-[0_0_0_3px_rgba(20,63,42,0.1)] focus:outline-none disabled:bg-crm-bg disabled:opacity-70',
  selectSm: 'crm-select h-[34px] rounded-lg border border-crm-line-strong bg-white py-1 pl-2.5 text-xs font-semibold text-crm-ink focus:border-crm-forest focus:outline-none',
  textarea: 'min-h-[74px] w-full resize-y rounded-[9px] border border-crm-line-strong bg-white px-3 py-2 font-crm-sans text-[13px] text-crm-ink focus:border-crm-forest focus:shadow-[0_0_0_3px_rgba(20,63,42,0.1)] focus:outline-none disabled:bg-crm-bg disabled:opacity-70',
  inputError: 'border-crm-danger focus:border-crm-danger',
  formError: 'mb-3 flex items-center gap-2 rounded-[10px] border border-[#edc6bb] bg-[#fbeee9] px-3.5 py-2.5 text-[12.5px] text-[#8f3a29]',
  noticeWarning: 'flex items-center gap-2 rounded-[10px] border border-[#ead1a1] bg-[#fcf4e1] px-3.5 py-2.5 text-[12.5px] text-[#7a5411]',
  noticeInfo: 'flex items-center gap-2 rounded-[10px] border border-[#cbd9cd] bg-[#eef4ec] px-3.5 py-2.5 text-[12.5px] text-[#244a34]',
  filterBar: 'flex flex-wrap items-center gap-2.5',
  searchWrap: 'relative flex-[1_1_250px] max-w-[340px]',
  searchIcon: 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted',
  searchInput: 'h-[38px] w-full rounded-[10px] border border-crm-line-strong bg-crm-surface pl-9 pr-8 font-crm-sans text-[13px] text-crm-ink focus:border-crm-forest focus:outline-none',
  searchClear: 'absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-crm-muted hover:bg-crm-bg',
  tabRow: 'flex flex-wrap gap-1.5',
  tabBtn: 'h-9 whitespace-nowrap rounded-full border px-3.5 text-[12.5px] font-semibold transition',
  tabBtnInactive: 'border-crm-line-strong bg-crm-surface text-crm-ink-soft hover:bg-crm-bg',
  tabBtnActive: 'border-crm-forest bg-crm-forest text-white hover:bg-[#1c5337]',
  underlineTabs: 'flex gap-1 overflow-x-auto border-b border-crm-line',
  underlineTab: 'relative inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2.5 font-crm-sans text-[13px] font-bold',
  underlineTabInactive: 'text-crm-muted hover:text-crm-forest-deep',
  underlineTabActive: 'text-crm-forest-deep after:absolute after:inset-x-0 after:bottom-0 after:border-b-[2.5px] after:border-crm-forest',
  tableCard: 'overflow-hidden rounded-2xl border border-crm-line bg-crm-surface p-0 shadow-crm',
  tableWrap: 'crm-table-wrap max-w-full overflow-x-auto',
  table: 'w-full border-collapse text-[13px]',
  th: 'sticky top-0 z-[1] whitespace-nowrap border-b border-crm-line bg-crm-tint px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-crm-muted',
  thRight: 'text-right',
  td: 'border-b border-[#f0ebe2] px-4 py-3.5 align-middle',
  formGridTwo: 'grid grid-cols-1 gap-3.5 sm:grid-cols-2',
  formSection: 'flex flex-col gap-3 border-b border-crm-line pb-3.5 last:border-b-0 last:pb-0',
  modalBody: 'flex flex-col gap-4 overflow-y-auto px-5.5 py-4.5',
  modalFooter: 'flex flex-wrap items-center justify-between gap-2.5 border-t border-crm-line bg-crm-tint px-5.5 py-3',
  modalFootNote: 'm-0 text-[11.5px] text-crm-muted',
  modalFootActions: 'ml-auto flex items-center gap-2',
  catalogForm: 'flex min-h-0 flex-1 flex-col',
  mutedText: 'text-xs text-crm-soft',
  hallChip: 'rounded-md bg-[#f3ecdd] px-2 py-0.5 text-[11px] font-bold text-crm-forest-deep',
  hallChips: 'flex flex-wrap gap-1.5',
  rowActions: 'flex items-center justify-end gap-1.5',
  brandIconWrap: 'grid h-[38px] w-[38px] flex-none place-items-center rounded-[11px] border border-crm-gold-line/30 bg-white/[0.08]',
  brandWordmark: 'flex flex-col leading-[1.1]',
  brandName: 'font-crm-serif text-[1.32rem] font-semibold tracking-[0.04em] text-[#f4dfae]',
  brandTag: 'mt-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[#f3f0e9]/60',
  avatarSm: 'grid h-[34px] w-[34px] flex-none place-items-center rounded-full bg-[#efe6d4] text-[11.5px] font-bold text-crm-forest-deep',
  flagChip: 'inline-flex items-center gap-1 rounded-full bg-[#faf1dc] px-2 py-0.5 text-[10.5px] font-bold text-crm-gold-ink',
  skel: 'crm-shimmer block rounded-lg',
};

/* -------------------------------------------------------------------------- */
/* Toasts                                                                      */
/* -------------------------------------------------------------------------- */

export type ToastTone = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; tone: ToastTone };
type ToastContextValue = { notify: (message: string, tone?: ToastTone) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

const TOAST_ICONS = {
  success: CheckCircle2,
  error: TriangleAlert,
  info: Info,
} as const;

const TOAST_TONES: Record<ToastTone, string> = {
  success: 'border-l-[3.5px] border-l-crm-booked text-crm-booked',
  error: 'border-l-[3.5px] border-l-crm-danger text-crm-danger',
  info: 'border-l-[3.5px] border-l-crm-gold text-crm-gold-ink',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = ++nextId.current;
    setToasts(prev => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), 4200);
  }, [dismiss]);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          className="pointer-events-none fixed right-5 bottom-5 z-[9999] flex w-[min(360px,calc(100vw-28px))] flex-col items-end gap-2 font-crm-sans"
          role="region"
          aria-label="Notifications"
          aria-live="polite"
        >
          {toasts.map(toast => {
            const Icon = TOAST_ICONS[toast.tone];
            return (
              <div
                key={toast.id}
                className={clsx(
                  'pointer-events-auto flex w-full animate-crm-toast items-start gap-2.5 rounded-[11px] border border-crm-line-strong bg-crm-surface px-3.5 py-2.5 shadow-[0_12px_28px_rgba(11,38,25,0.16)]',
                  TOAST_TONES[toast.tone],
                )}
              >
                <Icon size={18} className="mt-0.5 flex-none" aria-hidden="true" />
                <p className="m-0 flex-1 text-[12.5px] font-semibold text-crm-ink">{toast.message}</p>
                <button
                  type="button"
                  className="grid h-6 w-6 place-items-center rounded-full text-crm-muted hover:bg-crm-bg"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(toast.id)}
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

/* -------------------------------------------------------------------------- */
/* Dialogs                                                                     */
/* -------------------------------------------------------------------------- */

let scrollLocks = 0;
function lockScroll() {
  if (scrollLocks === 0) document.documentElement.classList.add('is-modal-open');
  scrollLocks += 1;
}
function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) document.documentElement.classList.remove('is-modal-open');
}

type ModalProps = {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  onClose: () => void;
  children: ReactNode;
};

export function Modal({ title, eyebrow, subtitle, size = 'md', onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    lockScroll();
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      unlockScroll();
    };
  }, []);

  const widthClass = size === 'sm' ? 'w-[440px]' : size === 'lg' ? 'w-[820px]' : 'w-[620px]';

  return (
    <dialog
      ref={ref}
      className={clsx('crm-modal m-auto max-h-[calc(100vh-24px)] max-w-[calc(100vw-24px)] overflow-visible rounded-[18px] border-0 bg-transparent p-0 font-crm-sans', widthClass)}
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault();
        onCloseRef.current();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <div className="flex max-h-[calc(100vh-36px)] flex-col overflow-hidden rounded-[18px] border border-crm-line bg-crm-surface text-crm-ink shadow-[0_24px_56px_rgba(11,38,25,0.24)]">
        <header className="flex items-start justify-between gap-3.5 border-b border-crm-line bg-crm-tint px-5.5 pt-4.5 pb-3.5">
          <div>
            {eyebrow && <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-crm-gold-ink">{eyebrow}</p>}
            <h2 id={titleId} className="m-0 font-crm-serif text-[1.65rem] font-bold text-crm-forest-deep">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12.5px] text-crm-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="grid h-8 w-8 flex-none place-items-center rounded-full border border-crm-line-strong bg-crm-surface text-crm-ink-soft hover:bg-crm-bg"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <Modal title={title} size="sm" onClose={() => { if (!busy) onClose(); }}>
      <div className={tw.modalBody}>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-[10px] bg-[#fbeae4] text-crm-danger" aria-hidden="true">
            <AlertTriangle size={22} />
          </span>
          <p className="m-0 text-[13.5px] text-crm-ink-soft">{message}</p>
        </div>
      </div>
      <div className={tw.modalFooter}>
        <button type="button" className={tw.btnGhost} onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={tw.btnDanger} onClick={onConfirm} disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {busy ? 'Removing…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Small display primitives & Skeleton Loader                                  */
/* -------------------------------------------------------------------------- */

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const BADGE_TONES: Record<Tone, string> = {
  success: 'bg-[#e5f1e7] text-[#225a37]',
  warning: 'bg-[#f3e6ca] text-[#705018]',
  danger: 'bg-[#f8e3dc] text-[#9c402c]',
  info: 'bg-[#e3ebe7] text-[#36564a]',
  neutral: 'bg-[#eeeadf] text-[#5b574f]',
};

export function Badge({
  children,
  tone = 'neutral',
  dot = true,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={clsx('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold', BADGE_TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={clsx('flex-none animate-spin', className)} aria-hidden="true" />;
}

export type LoadingVariant = 'table' | 'cards' | 'calendar' | 'detail' | 'split' | 'form' | 'report' | 'rail';

function Skel({ w, h = 12, r }: { w?: string | number; h?: number; r?: number }) {
  return (
    <span
      className={tw.skel}
      style={{ width: w ?? '100%', height: h, ...(r !== undefined ? { borderRadius: r } : {}) }}
      aria-hidden="true"
    />
  );
}

export function LoadingState({
  label = 'Loading…',
  variant = 'table',
}: {
  label?: string;
  variant?: LoadingVariant;
}) {
  return (
    <div
      className={variant === 'rail' ? 'flex flex-col gap-2.5 py-1' : 'flex w-full flex-col items-stretch gap-3.5 px-5 py-4.5'}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <span className="sr-only">{label}</span>

      {variant === 'rail' && (
        <div className="flex flex-col gap-2.5">
          {[0, 1, 2].map(i => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-crm-line bg-crm-surface p-2.5">
              <span className={clsx(tw.skel, 'h-12 w-12 flex-none rounded-lg')} aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skel w="62%" h={13} />
                <Skel w="84%" h={11} />
                <Skel w="40%" h={10} />
              </div>
              <Skel w={66} h={22} r={999} />
            </div>
          ))}
        </div>
      )}

      {variant === 'cards' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[0, 1].map(panel => (
            <div key={panel} className="flex flex-col gap-3 rounded-[14px] border border-crm-line bg-crm-surface p-4">
              <div className="flex items-center justify-between gap-2.5">
                <Skel w="42%" h={18} />
                <Skel w={86} h={30} r={999} />
              </div>
              {[0, 1, 2, 3].map(row => (
                <div key={row} className="flex items-center gap-3">
                  <span className={clsx(tw.skel, 'h-[38px] w-14 flex-none rounded-lg')} aria-hidden="true" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Skel w="55%" h={13} />
                    <Skel w="35%" h={10} />
                  </div>
                  <Skel w={62} h={24} r={999} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {variant === 'calendar' && (
        <div className="flex flex-col gap-2.5">
          <div className="grid grid-cols-[110px_repeat(3,minmax(0,1fr))] items-center gap-2 border-b border-[#f0ebe2] py-2 lg:grid-cols-[160px_repeat(7,minmax(0,1fr))]">
            <Skel w="68%" h={12} />
            {[0, 1, 2, 3, 4, 5, 6].map(d => (
              <span key={d} className={d >= 3 ? 'hidden lg:block' : 'block'}><Skel w="72%" h={12} /></span>
            ))}
          </div>
          {[0, 1, 2, 3, 4].map(row => (
            <div key={row} className="grid grid-cols-[110px_repeat(3,minmax(0,1fr))] items-center gap-2 border-b border-[#f0ebe2] py-2 last:border-b-0 lg:grid-cols-[160px_repeat(7,minmax(0,1fr))]">
              <div className="flex items-center gap-2.5">
                <span className={clsx(tw.skel, 'h-[34px] w-[50px] flex-none rounded-lg')} aria-hidden="true" />
                <Skel w="55%" h={12} />
              </div>
              {[0, 1, 2, 3, 4, 5, 6].map(col => (
                <span key={col} className={col >= 3 ? 'hidden lg:block' : 'block'}>
                  <Skel w="100%" h={(row + col) % 3 === 0 ? 36 : 16} r={8} />
                </span>
              ))}
            </div>
          ))}
        </div>
      )}

      {variant === 'detail' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <div className="flex flex-col gap-3 rounded-[14px] border border-crm-line bg-crm-surface p-4">
            <div className="flex items-center gap-2.5">
              <Skel w={96} h={26} r={999} />
              <Skel w={112} h={26} r={999} />
            </div>
            <Skel w="100%" h={250} r={12} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skel w="100%" h={52} r={10} />
              <Skel w="100%" h={52} r={10} />
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-[14px] border border-crm-line bg-crm-surface p-4">
              <Skel w="48%" h={17} />
              {[0, 1, 2, 3].map(r => (
                <div key={r} className="flex items-center justify-between gap-2">
                  <Skel w="36%" h={11} />
                  <Skel w="44%" h={12} />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 rounded-[14px] border border-crm-line bg-crm-surface p-4">
              <Skel w="44%" h={17} />
              {[0, 1, 2].map(r => (
                <div key={r} className="flex items-center gap-2.5">
                  <span className={clsx(tw.skel, 'h-6 w-6 flex-none rounded-full')} aria-hidden="true" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skel w="62%" h={12} />
                    <Skel w="40%" h={10} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {variant === 'split' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="flex flex-col gap-3 rounded-[14px] border border-crm-line bg-crm-surface p-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="flex items-center gap-3">
                <span className={clsx(tw.skel, 'h-[38px] w-[38px] flex-none rounded-full')} aria-hidden="true" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skel w="58%" h={12} />
                  <Skel w="86%" h={10} />
                </div>
                <Skel w={52} h={20} r={999} />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3 rounded-[14px] border border-crm-line bg-crm-surface p-4">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex flex-1 flex-col gap-1.5">
                <Skel w="38%" h={20} />
                <Skel w="52%" h={11} />
              </div>
              <Skel w={96} h={30} r={999} />
            </div>
            <Skel w="100%" h={74} r={10} />
            <Skel w="100%" h={128} r={12} />
            <div className="flex flex-wrap items-center gap-2.5">
              <Skel w={96} h={36} r={9} />
              <Skel w={110} h={36} r={9} />
              <Skel w={140} h={36} r={9} />
            </div>
          </div>
        </div>
      )}

      {variant === 'form' && (
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Skel w="34%" h={11} /><Skel w="100%" h={40} r={9} /></div>
            <div className="flex flex-col gap-1.5"><Skel w="42%" h={11} /><Skel w="100%" h={40} r={9} /></div>
          </div>
          <div className="flex flex-col gap-1.5"><Skel w="26%" h={11} /><Skel w="100%" h={40} r={9} /></div>
          <div className="flex flex-col gap-1.5"><Skel w="32%" h={11} /><Skel w="100%" h={88} r={9} /></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Skel w="38%" h={11} /><Skel w="100%" h={40} r={9} /></div>
            <div className="flex flex-col gap-1.5"><Skel w="30%" h={11} /><Skel w="100%" h={40} r={9} /></div>
          </div>
        </div>
      )}

      {variant === 'report' && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="flex flex-col gap-2 rounded-xl border border-crm-line bg-crm-tint p-3.5">
                <Skel w="48%" h={11} />
                <Skel w="62%" h={24} />
              </div>
            ))}
          </div>
          <div className="flex flex-col">
            {[0, 1, 2, 3].map(row => (
              <div key={row} className="grid grid-cols-1 items-center gap-2.5 border-b border-[#f0ebe2] py-3.5 last:border-b-0 sm:grid-cols-[2fr_1fr_1fr_0.8fr_0.7fr] sm:gap-4">
                <div className="flex items-center gap-2.5">
                  <span className={clsx(tw.skel, 'h-[34px] w-[34px] flex-none rounded-full')} aria-hidden="true" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skel w="58%" h={12} />
                    <Skel w="40%" h={10} />
                  </div>
                </div>
                <Skel w="68%" h={12} />
                <Skel w="74%" h={12} />
                <Skel w="56%" h={12} />
                <Skel w={68} h={24} r={999} />
              </div>
            ))}
          </div>
        </>
      )}

      {variant === 'table' && (
        <div className="flex flex-col">
          <div className="hidden grid-cols-[2fr_1fr_1fr_0.8fr_0.7fr] gap-4 border-b border-crm-line pb-3 sm:grid">
            <Skel w="32%" h={11} />
            <Skel w="48%" h={11} />
            <Skel w="44%" h={11} />
            <Skel w="50%" h={11} />
            <div className="flex justify-end"><Skel w="56%" h={11} /></div>
          </div>
          {[0, 1, 2, 3, 4].map(row => (
            <div key={row} className="grid grid-cols-1 items-center gap-2.5 border-b border-[#f0ebe2] py-3.5 last:border-b-0 last:pb-0.5 sm:grid-cols-[2fr_1fr_1fr_0.8fr_0.7fr] sm:gap-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className={clsx(tw.skel, 'h-[38px] w-14 flex-none rounded-lg')} aria-hidden="true" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skel w={row % 2 === 0 ? '68%' : '54%'} h={13} />
                  <Skel w="42%" h={10} />
                </div>
              </div>
              <Skel w="68%" h={12} />
              <Skel w="58%" h={12} />
              <Skel w={68} h={24} r={999} />
              <div className="flex justify-end gap-1.5">
                <Skel w={28} h={28} r={8} />
                <Skel w={28} h={28} r={8} />
                <Skel w={28} h={28} r={8} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AarambikaMonogram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" fill="none" aria-hidden="true" className={className}>
      <path d="M32 6L12 50h7.5l4.4-10.2h16.2L44.5 50H52L32 6zm-5.4 27.6L32 21.1l5.4 12.5H26.6z" fill="url(#crmGoldA)" />
      <path d="M22.5 22.8c-2.6-2.2-6.2-1.9-7.4.6-1.1 2.2.8 4.9 3.8 5.2-2.7 1.4-3.7 4.4-2 6.3 1.7 1.8 4.9 1.2 6.5-1.4" fill="url(#crmGoldLeaf)" opacity="0.92" />
      <circle cx="29.5" cy="24.5" r="2.1" fill="#F8F3E6" />
      <circle cx="33.2" cy="22.8" r="2.3" fill="#FFFDF8" />
      <circle cx="34.5" cy="26.5" r="2.2" fill="#F6EBD2" />
      <circle cx="30.8" cy="28.1" r="2.1" fill="#FFFDF8" />
      <circle cx="28.1" cy="27.2" r="2.0" fill="#F3E5C5" />
      <circle cx="31.3" cy="25.8" r="1.4" fill="#D5A644" />
      <defs>
        <linearGradient id="crmGoldA" x1="12" y1="6" x2="52" y2="50" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EBD29B" />
          <stop offset="0.52" stopColor="#C9A252" />
          <stop offset="1" stopColor="#9C7830" />
        </linearGradient>
        <linearGradient id="crmGoldLeaf" x1="14" y1="21" x2="25" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F0DBA8" />
          <stop offset="1" stopColor="#B48E40" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function LotusFlourish({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={clsx('flex items-center gap-2 text-crm-gold-line', compact ? 'max-w-[160px]' : 'w-full max-w-[240px]', className)} aria-hidden="true">
      <span className="h-px flex-1 bg-current opacity-60" />
      <svg viewBox="0 0 36 22" fill="none" className="h-[18px] w-[30px] flex-none text-crm-gold-ink">
        <path d="M18 3c-2.6 4.4-2.6 10.6 0 15 2.6-4.4 2.6-10.6 0-15z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M18 18c-3.8-1-7.4-4-8.8-8.8 4.4.4 7.3 3.2 8.8 8.8z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M18 18c3.8-1 7.4-4 8.8-8.8-4.4.4-7.3 3.2-8.8 8.8z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M18 18c-5.4.4-10-.8-13.5-3.8 3.6-1.2 8.2-.4 13.5 3.8z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
        <path d="M18 18c5.4.4 10-.8 13.5-3.8-3.6-1.2-8.2-.4-13.5 3.8z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
      </svg>
      <span className="h-px flex-1 bg-current opacity-60" />
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
  icon,
}: {
  title: string;
  message: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-11 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-xl border border-crm-line bg-crm-bg text-crm-gold-ink" aria-hidden="true">
        {icon ?? <Inbox size={24} />}
      </span>
      <h3 className="mt-1 mb-0 font-crm-serif text-[1.35rem] font-semibold text-crm-forest-deep">{title}</h3>
      <p className="mb-1.5 max-w-[44ch] text-[13px] text-crm-muted">{message}</p>
      {action}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Pagination                                                                  */
/* -------------------------------------------------------------------------- */

function pageWindow(current: number, last: number): Array<number | 'gap'> {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
  const pages = new Set<number>([1, last, current - 1, current, current + 1]);
  const sorted = Array.from(pages).filter(page => page >= 1 && page <= last).sort((a, b) => a - b);
  const result: Array<number | 'gap'> = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push('gap');
    result.push(page);
  });
  return result;
}

export function Pagination({
  page,
  lastPage,
  total,
  from,
  to,
  onChange,
}: {
  page: number;
  lastPage: number;
  total: number;
  from: number | null;
  to: number | null;
  onChange: (page: number) => void;
}) {
  if (total === 0) return null;
  const pages = pageWindow(page, lastPage);
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3 px-0.5 py-1.5">
      <p className="m-0 text-[12.5px] text-crm-muted">
        Showing <strong>{from ?? 0}–{to ?? 0}</strong> of <strong>{total}</strong>
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="grid h-8 min-w-[32px] place-items-center rounded-lg border border-crm-line-strong bg-crm-surface px-2 font-crm-sans text-[12.5px] font-bold text-crm-ink hover:bg-crm-bg disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        {pages.map((item, index) => item === 'gap' ? (
          <span key={'gap-' + index} className="px-1 text-crm-muted" aria-hidden="true">…</span>
        ) : (
          <button
            key={item}
            type="button"
            className={clsx(
              'grid h-8 min-w-[32px] place-items-center rounded-lg border px-2 font-crm-sans text-[12.5px] font-bold',
              item === page
                ? 'border-crm-forest bg-crm-forest text-white'
                : 'border-crm-line-strong bg-crm-surface text-crm-ink hover:bg-crm-bg',
            )}
            onClick={() => onChange(item)}
            aria-current={item === page ? 'page' : undefined}
            aria-label={'Page ' + item}
          >
            {item}
          </button>
        ))}
        <button
          type="button"
          className="grid h-8 min-w-[32px] place-items-center rounded-lg border border-crm-line-strong bg-crm-surface px-2 font-crm-sans text-[12.5px] font-bold text-crm-ink hover:bg-crm-bg disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onChange(page + 1)}
          disabled={page >= lastPage}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Debounce hook & reusable filterable pickers                                 */
/* -------------------------------------------------------------------------- */

export function useDebouncedValue<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export type PickerOption = {
  value: string;
  label: string;
  sub?: string;
  disabled?: boolean;
};

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Select an option…',
  searchPlaceholder = 'Search options…',
  disabled = false,
  ariaLabel,
}: {
  options: PickerOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selected = options.find(opt => opt.value === value);
  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter(opt => `${opt.label} ${opt.sub || ''}`.toLowerCase().includes(q))
    : options;

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => { if (!disabled) { setQuery(''); setOpen(v => !v); } }}
        className={clsx(tw.select, 'flex items-center justify-between text-left', !selected && 'text-crm-muted')}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-30 mt-1 overflow-hidden rounded-[11px] border border-crm-line-strong bg-crm-surface shadow-[0_14px_32px_rgba(11,38,25,0.16)]">
          <div className="border-b border-crm-line bg-crm-tint p-2">
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-8 w-full rounded-lg border border-crm-line-strong bg-white px-2.5 text-xs text-crm-ink focus:border-crm-forest focus:outline-none"
              autoFocus
            />
          </div>
          <ul role="listbox" className="m-0 max-h-56 list-none overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-center text-xs text-crm-muted">No matching options</li>
            ) : (
              filtered.map(opt => {
                const active = opt.value === value;
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      disabled={opt.disabled}
                      onClick={() => { onChange(opt.value); setOpen(false); }}
                      className={clsx(
                        'flex w-full flex-col items-start rounded-lg px-2.5 py-2 text-left text-[12.5px] transition disabled:opacity-45',
                        active ? 'bg-crm-forest-soft font-bold text-crm-forest-deep' : 'text-crm-ink hover:bg-crm-bg',
                      )}
                    >
                      <span className="truncate">{opt.label}</span>
                      {opt.sub && <small className="text-[11px] font-normal text-crm-muted">{opt.sub}</small>}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export function MultiSelectChips({
  options,
  values,
  onChange,
  emptyMessage = 'No active options available.',
  disabled = false,
}: {
  options: PickerOption[];
  values: string[];
  onChange: (next: string[]) => void;
  emptyMessage?: string;
  disabled?: boolean;
}) {
  const [filter, setFilter] = useState('');
  const selectedSet = useMemo(() => new Set(values.map(String)), [values]);
  const q = filter.trim().toLowerCase();
  const visible = q ? options.filter(o => `${o.label} ${o.sub || ''}`.toLowerCase().includes(q)) : options;

  const toggle = (val: string) => {
    if (disabled) return;
    if (selectedSet.has(val)) onChange(values.filter(v => String(v) !== val));
    else onChange([...values, val]);
  };

  if (options.length === 0) {
    return <p className="m-0 rounded-[9px] border border-dashed border-crm-line-strong bg-crm-tint px-3 py-2.5 text-xs text-crm-muted">{emptyMessage}</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {options.length > 6 && (
        <input
          type="search"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter groups…"
          className="h-8 w-full rounded-lg border border-crm-line-strong bg-white px-2.5 text-xs text-crm-ink focus:border-crm-forest focus:outline-none"
          disabled={disabled}
        />
      )}
      <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-[10px] border border-crm-line bg-crm-tint p-2">
        {visible.length === 0 ? (
          <span className="px-1.5 py-1 text-xs text-crm-muted">No matches</span>
        ) : (
          visible.map(opt => {
            const checked = selectedSet.has(String(opt.value));
            return (
              <button
                key={opt.value}
                type="button"
                disabled={disabled || opt.disabled}
                aria-pressed={checked}
                onClick={() => toggle(String(opt.value))}
                className={clsx(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-45',
                  checked
                    ? 'border-crm-forest bg-crm-forest text-white'
                    : 'border-crm-line-strong bg-crm-surface text-crm-ink-soft hover:bg-crm-bg',
                )}
              >
                <span>{opt.label}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
