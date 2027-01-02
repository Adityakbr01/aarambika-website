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
import styles from './Crm.module.css';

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
        <div className={styles.toastStack} role="region" aria-label="Notifications" aria-live="polite">
          {toasts.map(toast => {
            const Icon = TOAST_ICONS[toast.tone];
            return (
              <div key={toast.id} className={clsx(styles.toast, styles['toast_' + toast.tone])}>
                <Icon size={18} className={styles.toastIcon} aria-hidden="true" />
                <p className={styles.toastMessage}>{toast.message}</p>
                <button
                  type="button"
                  className={styles.toastClose}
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

  const sizeClass = size === 'sm' ? styles.modalSm : size === 'lg' ? styles.modalLg : styles.modalMd;

  return (
    <dialog
      ref={ref}
      className={clsx(styles.modal, sizeClass)}
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault();
        onCloseRef.current();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <div className={styles.modalPanel}>
        <header className={styles.modalHeader}>
          <div>
            {eyebrow && <p className={styles.modalEyebrow}>{eyebrow}</p>}
            <h2 id={titleId} className={styles.modalTitle}>{title}</h2>
            {subtitle && <p className={styles.modalSubtitle}>{subtitle}</p>}
          </div>
          <button type="button" className={styles.modalClose} onClick={onClose} aria-label="Close dialog">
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
      <div className={styles.modalBody}>
        <div className={styles.confirmBody}>
          <span className={styles.confirmIcon} aria-hidden="true">
            <AlertTriangle size={22} />
          </span>
          <p className={styles.confirmText}>{message}</p>
        </div>
      </div>
      <div className={styles.modalFooter}>
        <button type="button" className={styles.btnGhost} onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={styles.btnDanger} onClick={onConfirm} disabled={busy}>
          {busy && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
          {busy ? 'Removing…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Small display primitives                                                    */
/* -------------------------------------------------------------------------- */

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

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
    <span className={clsx(styles.badge, styles['badge_' + tone], className)}>
      {dot && <span className={styles.badgeDot} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={clsx(styles.spin, className)} aria-hidden="true" />;
}

export type LoadingVariant = 'table' | 'cards' | 'calendar' | 'detail' | 'split' | 'form' | 'report' | 'rail';

function Skel({ w, h = 12, r }: { w?: string | number; h?: number; r?: number }) {
  return (
    <span
      className={styles.skel}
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
    <div className={variant === 'rail' ? styles.railLoading : styles.loadingState} role="status" aria-live="polite" aria-label={label}>
      <span className={styles.srOnly}>{label}</span>

      {variant === 'rail' && (
        <div className={styles.skelRail}>
          {[0, 1, 2].map(i => (
            <div key={i} className={styles.skelRailCard}>
              <span className={clsx(styles.skel, styles.skelThumb)} style={{ width: 48, height: 48 }} aria-hidden="true" />
              <div className={styles.skelStack}>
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
        <div className={styles.skelCardsGrid}>
          {[0, 1].map(panel => (
            <div key={panel} className={styles.skelPanel}>
              <div className={styles.skelRowFlex} style={{ justifyContent: 'space-between' }}>
                <Skel w="42%" h={18} />
                <Skel w={86} h={30} r={999} />
              </div>
              {[0, 1, 2, 3].map(row => (
                <div key={row} className={styles.skelRowFlex}>
                  <span className={clsx(styles.skel, styles.skelThumb)} aria-hidden="true" />
                  <div className={styles.skelStack}>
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
        <div className={styles.skelCalGrid}>
          <div className={styles.skelCalRow}>
            <Skel w="68%" h={12} />
            {[0, 1, 2, 3, 4, 5, 6].map(d => <Skel key={d} w="72%" h={12} />)}
          </div>
          {[0, 1, 2, 3, 4].map(row => (
            <div key={row} className={styles.skelCalRow}>
              <div className={styles.skelRowFlex}>
                <span className={clsx(styles.skel, styles.skelThumb)} style={{ width: 50, height: 34 }} aria-hidden="true" />
                <Skel w="55%" h={12} />
              </div>
              {[0, 1, 2, 3, 4, 5, 6].map(col => (
                <Skel key={col} w="100%" h={(row + col) % 3 === 0 ? 36 : 16} r={8} />
              ))}
            </div>
          ))}
        </div>
      )}

      {variant === 'detail' && (
        <div className={styles.skelDetailGrid}>
          <div className={styles.skelPanel}>
            <div className={styles.skelRowFlex}>
              <Skel w={96} h={26} r={999} />
              <Skel w={112} h={26} r={999} />
            </div>
            <Skel w="100%" h={250} r={12} />
            <div className={styles.skelFormGrid}>
              <Skel w="100%" h={52} r={10} />
              <Skel w="100%" h={52} r={10} />
            </div>
          </div>
          <div className={styles.skelStack} style={{ gap: 16 }}>
            <div className={styles.skelPanel}>
              <Skel w="48%" h={17} />
              {[0, 1, 2, 3].map(r => (
                <div key={r} className={styles.skelRowFlex} style={{ justifyContent: 'space-between' }}>
                  <Skel w="36%" h={11} />
                  <Skel w="44%" h={12} />
                </div>
              ))}
            </div>
            <div className={styles.skelPanel}>
              <Skel w="44%" h={17} />
              {[0, 1, 2].map(r => (
                <div key={r} className={styles.skelRowFlex}>
                  <span className={clsx(styles.skel, styles.skelCircle)} style={{ width: 24, height: 24 }} aria-hidden="true" />
                  <div className={styles.skelStack}>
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
        <div className={styles.skelSplitGrid}>
          <div className={styles.skelPanel}>
            {[0, 1, 2, 3].map(i => (
              <div key={i} className={styles.skelRowFlex}>
                <span className={clsx(styles.skel, styles.skelCircle)} style={{ width: 38, height: 38 }} aria-hidden="true" />
                <div className={styles.skelStack}>
                  <Skel w="58%" h={12} />
                  <Skel w="86%" h={10} />
                </div>
                <Skel w={52} h={20} r={999} />
              </div>
            ))}
          </div>
          <div className={styles.skelPanel}>
            <div className={styles.skelRowFlex} style={{ justifyContent: 'space-between' }}>
              <div className={styles.skelStack}>
                <Skel w="38%" h={20} />
                <Skel w="52%" h={11} />
              </div>
              <Skel w={96} h={30} r={999} />
            </div>
            <Skel w="100%" h={74} r={10} />
            <Skel w="100%" h={128} r={12} />
            <div className={styles.skelRowFlex}>
              <Skel w={96} h={36} r={9} />
              <Skel w={110} h={36} r={9} />
              <Skel w={140} h={36} r={9} />
            </div>
          </div>
        </div>
      )}

      {variant === 'form' && (
        <div className={styles.skelForm}>
          <div className={styles.skelFormGrid}>
            <div className={styles.skelField}><Skel w="34%" h={11} /><Skel w="100%" h={40} r={9} /></div>
            <div className={styles.skelField}><Skel w="42%" h={11} /><Skel w="100%" h={40} r={9} /></div>
          </div>
          <div className={styles.skelField}><Skel w="26%" h={11} /><Skel w="100%" h={40} r={9} /></div>
          <div className={styles.skelField}><Skel w="32%" h={11} /><Skel w="100%" h={88} r={9} /></div>
          <div className={styles.skelFormGrid}>
            <div className={styles.skelField}><Skel w="38%" h={11} /><Skel w="100%" h={40} r={9} /></div>
            <div className={styles.skelField}><Skel w="30%" h={11} /><Skel w="100%" h={40} r={9} /></div>
          </div>
        </div>
      )}

      {variant === 'report' && (
        <>
          <div className={styles.skelKpiGrid}>
            {[0, 1, 2, 3].map(i => (
              <div key={i} className={styles.skelKpiBox}>
                <Skel w="48%" h={11} />
                <Skel w="62%" h={24} />
              </div>
            ))}
          </div>
          <div className={styles.skelTable}>
            {[0, 1, 2, 3].map(row => (
              <div key={row} className={styles.skelTableRow}>
                <div className={styles.skelRowFlex}>
                  <span className={clsx(styles.skel, styles.skelCircle)} style={{ width: 34, height: 34 }} aria-hidden="true" />
                  <div className={styles.skelStack}>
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
        <div className={styles.skelTable}>
          <div className={styles.skelTableHead}>
            <Skel w="32%" h={11} />
            <Skel w="48%" h={11} />
            <Skel w="44%" h={11} />
            <Skel w="50%" h={11} />
            <div className={styles.skelActions}><Skel w="56%" h={11} /></div>
          </div>
          {[0, 1, 2, 3, 4].map(row => (
            <div key={row} className={styles.skelTableRow}>
              <div className={styles.skelRowFlex}>
                <span className={clsx(styles.skel, styles.skelThumb)} aria-hidden="true" />
                <div className={styles.skelStack}>
                  <Skel w={row % 2 === 0 ? '68%' : '54%'} h={13} />
                  <Skel w="42%" h={10} />
                </div>
              </div>
              <Skel w="68%" h={12} />
              <Skel w="58%" h={12} />
              <Skel w={68} h={24} r={999} />
              <div className={styles.skelActions}>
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
    <div className={clsx(styles.flourish, compact && styles.flourishCompact, className)} aria-hidden="true">
      <span className={styles.flourishLine} />
      <svg viewBox="0 0 36 22" fill="none" className={styles.flourishIcon}>
        <path d="M18 3c-2.6 4.4-2.6 10.6 0 15 2.6-4.4 2.6-10.6 0-15z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M18 18c-3.8-1-7.4-4-8.8-8.8 4.4.4 7.3 3.2 8.8 8.8z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M18 18c3.8-1 7.4-4 8.8-8.8-4.4.4-7.3 3.2-8.8 8.8z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M18 18c-5.4.4-10-.8-13.5-3.8 3.6-1.2 8.2-.4 13.5 3.8z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
        <path d="M18 18c5.4.4 10-.8 13.5-3.8-3.6-1.2-8.2-.4-13.5 3.8z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
      </svg>
      <span className={styles.flourishLine} />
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
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon} aria-hidden="true">{icon ?? <Inbox size={24} />}</span>
      <h3 className={styles.emptyTitle}>{title}</h3>
      <p className={styles.emptyText}>{message}</p>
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
    <div className={styles.pagination}>
      <p className={styles.paginationInfo}>
        Showing <strong>{from ?? 0}–{to ?? 0}</strong> of <strong>{total}</strong>
      </p>
      <div className={styles.paginationControls}>
        <button
          type="button"
          className={styles.pageBtn}
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        {pages.map((item, index) => item === 'gap' ? (
          <span key={'gap-' + index} className={styles.pageEllipsis} aria-hidden="true">…</span>
        ) : (
          <button
            key={item}
            type="button"
            className={clsx(styles.pageBtn, item === page && styles.pageBtnActive)}
            onClick={() => onChange(item)}
            aria-current={item === page ? 'page' : undefined}
            aria-label={'Page ' + item}
          >
            {item}
          </button>
        ))}
        <button
          type="button"
          className={styles.pageBtn}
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
