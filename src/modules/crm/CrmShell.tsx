import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import {
  ArrowUpRight,
  BarChart3,
  Bookmark,
  CalendarDays,
  FileText,
  HelpCircle,
  Home,
  Layers,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Quote,
  Settings,
  X,
} from 'lucide-react';
import {
  crmRouteLabel,
  parseBookingDetailId,
  type CrmNavigate,
  type CrmRoute,
  type CrmStaticRoute,
} from './crmNav';
import type { CrmUser } from './crmApi';
import { formatLongDate, initials, todayISO } from './crmUtils';
import { AarambikaMonogram } from './crmUi';
import styles from './Crm.module.css';

const NAV_GROUPS: Array<{ label: string; items: Array<{ to: CrmStaticRoute; label: string; icon: typeof Home }> }> = [
  {
    label: 'Venue',
    items: [
      { to: '/crm', label: 'Overview', icon: Home },
      { to: '/crm/calendar', label: 'Calendar', icon: CalendarDays },
      { to: '/crm/bookings', label: 'Bookings', icon: Bookmark },
      { to: '/crm/events-areas', label: 'Events & areas', icon: Layers },
      { to: '/crm/enquiries', label: 'Enquiries', icon: MessageSquare },
    ],
  },
  {
    label: 'Content',
    items: [
      { to: '/crm/blogs', label: 'Blogs', icon: FileText },
      { to: '/crm/faqs', label: 'FAQs', icon: HelpCircle },
      { to: '/crm/testimonials', label: 'Testimonials', icon: Quote },
    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/crm/reports', label: 'Reports', icon: BarChart3 },
      { to: '/crm/settings', label: 'Settings', icon: Settings },
    ],
  },
];

type CrmShellProps = {
  route: CrmRoute;
  navigate: CrmNavigate;
  user: CrmUser;
  onLogout: () => Promise<void>;
  onNewBooking: () => void;
  children: ReactNode;
};

export default function CrmShell({ route, navigate, user, onLogout, onNewBooking, children }: CrmShellProps) {
  const [navOpen, setNavOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const isBookingDetail = parseBookingDetailId(route) !== null;

  useEffect(() => {
    setNavOpen(false);
  }, [route]);

  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navOpen]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className={styles.shell}>
      {navOpen && (
        <button
          type="button"
          className={styles.navScrim}
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      )}

      <aside className={clsx(styles.sidebar, navOpen && styles.sidebarOpen)} aria-label="CRM navigation">
        <div className={styles.sidebarTop}>
          <button
            type="button"
            className={styles.brandButton}
            onClick={() => navigate('/crm')}
            aria-label="Aarambika CRM overview"
          >
            <span className={styles.brandIconWrap}>
              <AarambikaMonogram className={styles.brandMonogram} />
            </span>
            <span className={styles.brandWordmark}>
              <strong>Aarambika</strong>
              <small>Venue workspace</small>
            </span>
          </button>
          <button
            type="button"
            className={styles.sidebarClose}
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Primary CRM sections">
          {NAV_GROUPS.map(group => (
            <div key={group.label} className={styles.navGroup}>
              <p className={styles.navGroupLabel}>{group.label}</p>
              <ul className={styles.navList}>
                {group.items.map(({ to, label, icon: Icon }) => {
                  const active = route === to || (to === '/crm/bookings' && isBookingDetail);
                  return (
                    <li key={to}>
                      <button
                        type="button"
                        className={clsx(styles.navItem, active && styles.navItemActive)}
                        onClick={() => navigate(to)}
                        aria-current={active ? 'page' : undefined}
                      >
                        <Icon size={17} strokeWidth={active ? 2 : 1.7} aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={styles.sidebarArtBox} aria-hidden="true">
          <img
            src="/images/crm/sidebar-botanical.webp"
            alt=""
            className={styles.sidebarBotanical}
            loading="eager"
          />
        </div>

        <div className={styles.sidebarFooter}>
          <a className={styles.sidebarWebsiteLink} href="/">
            <span>Website</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
          <span className={styles.sidebarFootSep} aria-hidden="true" />
          <button
            type="button"
            className={styles.sidebarLogout}
            onClick={() => void handleLogout()}
            disabled={loggingOut}
          >
            {loggingOut
              ? <Loader2 size={14} className={styles.spin} aria-hidden="true" />
              : <LogOut size={14} aria-hidden="true" />}
            <span>{loggingOut ? 'Leaving…' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.menuButton}
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation"
              aria-expanded={navOpen}
            >
              <Menu size={19} />
            </button>
            <div className={styles.topbarMeta}>
              <span className={styles.topbarCrumb}>
                <small>Workspace</small>
                <span aria-hidden="true">/</span>
                <strong>{crmRouteLabel(route)}</strong>
              </span>
              <span className={styles.topbarDatePill}>
                <CalendarDays size={13} aria-hidden="true" />
                {formatLongDate(todayISO())}
              </span>
            </div>
          </div>

          <div className={styles.topbarRight}>
            <button type="button" className={styles.topbarNew} onClick={onNewBooking}>
              <Plus size={15} strokeWidth={2.3} aria-hidden="true" />
              <span>New booking</span>
            </button>
            <button
              type="button"
              className={styles.profilePill}
              onClick={() => navigate('/crm/settings')}
              aria-label={'Account settings for ' + user.name}
              title={user.name + ' · Settings'}
            >
              <span className={styles.profileAvatar} aria-hidden="true">{initials(user.name)}</span>
              <span className={styles.profileName}>{user.name}</span>
            </button>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
