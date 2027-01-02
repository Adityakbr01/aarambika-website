import { useEffect, useMemo, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import {
  ArrowUpRight,
  BarChart3,
  Bookmark,
  Boxes,
  Building2,
  CalendarDays,
  CalendarOff,
  FileText,
  FolderTree,
  HelpCircle,
  Home,
  Images,
  Layers,
  LayoutTemplate,
  Loader2,
  LogOut,
  Mail,
  MailCheck,
  Menu,
  MessageSquare,
  PanelLeft,
  Plus,
  Quote,
  Send,
  Settings,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import {
  crmRouteLabel,
  parseBookingDetailId,
  parseEmailCampaignDetailId,
  type CrmNavigate,
  type CrmRoute,
  type CrmStaticRoute,
} from './crmNav';
import { useCrmAuth } from './crmAuth';
import type { CrmUser } from './crmApi';
import { formatLongDate, initials, todayISO } from './crmUtils';
import { AarambikaMonogram, ConfirmDialog, tw } from './crmUi';

type NavItemDef = {
  to: CrmStaticRoute;
  label: string;
  icon: typeof Home;
  requires?: 'email' | 'whatsapp' | 'any';
};

const NAV_GROUPS: Array<{ label: string; adminOnly?: boolean; items: NavItemDef[] }> = [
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
      { to: '/crm/categories', label: 'Categories', icon: FolderTree },
      { to: '/crm/gallery', label: 'Blogs gallery', icon: Images },
      { to: '/crm/blogs', label: 'Blogs', icon: FileText },
      { to: '/crm/clients', label: 'Clients', icon: Building2 },
      { to: '/crm/faqs', label: 'FAQs', icon: HelpCircle },
      { to: '/crm/testimonials', label: 'Testimonials', icon: Quote },
      { to: '/crm/newsletter', label: 'Newsletter', icon: Mail, requires: 'email' },
    ],
  },
  {
    label: 'Marketing',
    adminOnly: true,
    items: [
      { to: '/crm/groups', label: 'Groups', icon: Boxes, requires: 'any' },
      { to: '/crm/contacts', label: 'Contacts', icon: Users, requires: 'any' },
      { to: '/crm/holidays', label: 'Holidays', icon: CalendarOff },
      { to: '/crm/templates', label: 'Templates', icon: LayoutTemplate, requires: 'any' },
      { to: '/crm/pipelines', label: 'Pipelines', icon: Workflow, requires: 'whatsapp' },
      { to: '/crm/email-campaigns', label: 'Email campaigns', icon: MailCheck, requires: 'email' },
      { to: '/crm/whatsapp-campaigns', label: 'WhatsApp campaigns', icon: Send, requires: 'whatsapp' },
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

const SIDEBAR_KEY = 'aarambika_crm_sidebar_collapsed';

type CrmShellProps = {
  route: CrmRoute;
  navigate: CrmNavigate;
  user: CrmUser;
  onLogout: () => Promise<void>;
  onNewBooking: () => void;
  children: ReactNode;
};

export default function CrmShell({ route, navigate, user, onLogout, onNewBooking, children }: CrmShellProps) {
  const { isAdmin, hasEmail, hasWhatsApp } = useCrmAuth();
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return window.localStorage.getItem(SIDEBAR_KEY) === 'true'; } catch { return false; }
  });
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const isBookingDetail = parseBookingDetailId(route) !== null;
  const isEmailCampaignDetail = parseEmailCampaignDetailId(route) !== null;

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

  const toggleCollapse = () => {
    setCollapsed(prev => {
      const next = !prev;
      try { window.localStorage.setItem(SIDEBAR_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const visibleGroups = useMemo(() => {
    const allowed = (item: NavItemDef) => {
      if (item.requires === 'email') return hasEmail;
      if (item.requires === 'whatsapp') return hasWhatsApp;
      if (item.requires === 'any') return hasEmail || hasWhatsApp;
      return true;
    };
    return NAV_GROUPS
      .filter(group => !group.adminOnly || isAdmin)
      .map(group => ({ ...group, items: group.items.filter(allowed) }))
      .filter(group => group.items.length > 0);
  }, [isAdmin, hasEmail, hasWhatsApp]);

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  return (
    <div className="crm-scope flex min-h-screen bg-crm-bg font-crm-sans text-[14px] leading-normal text-crm-ink antialiased">
      {navOpen && (
        <button
          type="button"
          className="fixed inset-0 z-[35] bg-[#0b2619]/50 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      )}

      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 flex max-w-[84vw] flex-none flex-col overflow-hidden bg-crm-sidebar px-3 pt-3.5 pb-3 text-[#f3f0e9] transition-[transform,width] duration-200 lg:max-w-none lg:translate-x-0',
          collapsed ? 'w-[236px] lg:w-[76px] lg:px-2' : 'w-[236px]',
          navOpen ? 'translate-x-0 shadow-[24px_0_56px_rgba(11,38,25,0.35)]' : '-translate-x-[105%]',
        )}
        aria-label="CRM navigation"
      >
        <div className={clsx('relative z-[1] flex items-center border-b border-white/[0.08] px-1.5 pt-0.5 pb-3.5', collapsed ? 'justify-between lg:flex-col lg:gap-2' : 'justify-between')}>
          <button
            type="button"
            className="inline-flex items-center gap-2.5 text-left text-inherit"
            onClick={() => navigate('/crm')}
            aria-label="Aarambika CRM overview"
          >
            <span className={tw.brandIconWrap}>
              <AarambikaMonogram className="h-6 w-[26px]" />
            </span>
            <span className={clsx(tw.brandWordmark, collapsed && 'lg:hidden')}>
              <strong className={tw.brandName}>Aarambika</strong>
              <small className={tw.brandTag}>Venue workspace</small>
            </span>
          </button>
          <button
            type="button"
            className="hidden h-7 w-7 flex-none place-items-center rounded-lg border border-white/15 bg-white/[0.06] text-[#f3f0e9]/80 hover:bg-white/15 hover:text-white lg:grid"
            onClick={toggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <PanelLeft size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/15 bg-white/[0.06] text-white lg:hidden"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="crm-nav-scroll relative z-[1] min-h-0 flex-1 overflow-y-auto pt-2.5 pb-2" aria-label="Primary CRM sections">
          {visibleGroups.map(group => (
            <div key={group.label} className="mb-2 last:mb-0">
              <p className={clsx('mb-0.5 ml-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f3f0e9]/45', collapsed && 'lg:hidden')}>{group.label}</p>
              {collapsed && <div className="my-1.5 hidden border-t border-white/10 lg:block" aria-hidden="true" />}
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {group.items.map(({ to, label, icon: Icon }) => {
                  const active = route === to
                    || (to === '/crm/bookings' && isBookingDetail)
                    || (to === '/crm/email-campaigns' && isEmailCampaignDetail);
                  return (
                    <li key={to}>
                      <button
                        type="button"
                        title={collapsed ? label : undefined}
                        className={clsx(
                          'flex h-8 w-full items-center gap-2.5 rounded-[9px] px-3 text-left font-crm-sans text-[12.5px] transition',
                          collapsed && 'lg:justify-center lg:px-0',
                          active
                            ? 'bg-[#234935]/95 font-semibold text-white shadow-[inset_0_0_0_1px_rgba(218,194,140,0.3)]'
                            : 'font-medium text-[#f3f0e9]/80 hover:bg-white/[0.09] hover:text-white',
                        )}
                        onClick={() => navigate(to)}
                        aria-current={active ? 'page' : undefined}
                      >
                        <Icon size={16} strokeWidth={active ? 2 : 1.7} aria-hidden="true" className="flex-none" />
                        <span className={clsx('truncate', collapsed && 'lg:hidden')}>{label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={clsx('pointer-events-none absolute inset-x-0 bottom-0 z-0 flex items-end justify-start', collapsed && 'lg:opacity-0')} aria-hidden="true">
          <img
            src="/images/crm/sidebar-botanical.webp"
            alt=""
            className="block h-auto w-[224px] max-w-full object-contain object-left-bottom opacity-45"
            loading="eager"
          />
        </div>

        <div className={clsx('relative z-[1] flex items-center justify-between gap-1.5 rounded-[10px] border border-white/15 bg-[#091c13]/75 px-1.5 py-[7px] backdrop-blur-md', collapsed && 'lg:flex-col')}>
          <a
            className={clsx('inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-[7px] px-1.5 py-1.5 text-[11.5px] font-semibold text-[#f3f0e9]/85 hover:bg-white/10 hover:text-white', collapsed && 'lg:w-full')}
            href="/"
            title="Website"
          >
            <span className={clsx(collapsed && 'lg:hidden')}>Website</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
          <span className={clsx('h-4 w-px bg-white/15', collapsed && 'lg:hidden')} aria-hidden="true" />
          <button
            type="button"
            className={clsx('inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-[7px] px-1.5 py-1.5 text-[11.5px] font-semibold text-[#f3f0e9]/85 hover:bg-white/10 hover:text-white disabled:opacity-50', collapsed && 'lg:w-full')}
            onClick={() => setLogoutOpen(true)}
            disabled={loggingOut}
            title="Sign out"
          >
            {loggingOut
              ? <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              : <LogOut size={14} aria-hidden="true" />}
            <span className={clsx(collapsed && 'lg:hidden')}>{loggingOut ? 'Leaving…' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      <div className={clsx('flex min-w-0 flex-1 flex-col bg-crm-bg transition-[padding] duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[236px]')}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-crm-line bg-crm-surface/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-crm-line-strong bg-crm-surface text-crm-forest-deep lg:hidden"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation"
              aria-expanded={navOpen}
            >
              <Menu size={19} />
            </button>
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-crm-muted">
                <small className="text-[12.5px]">Workspace</small>
                <span aria-hidden="true">/</span>
                <strong className="font-bold text-crm-forest-deep">{crmRouteLabel(route)}</strong>
              </span>
              <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-crm-line bg-crm-bg px-3 py-1 text-xs font-semibold text-crm-ink-soft sm:inline-flex">
                <CalendarDays size={13} aria-hidden="true" />
                {formatLongDate(todayISO())}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-full bg-crm-forest font-crm-sans text-[13px] font-semibold text-white transition hover:bg-[#1c5337] sm:w-auto sm:px-4"
              onClick={onNewBooking}
            >
              <Plus size={15} strokeWidth={2.3} aria-hidden="true" />
              <span className="hidden sm:inline">New booking</span>
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full border border-crm-line bg-crm-surface p-[3px] text-crm-ink transition hover:bg-crm-bg sm:pr-3"
              onClick={() => navigate('/crm/settings')}
              aria-label={'Account settings for ' + user.name}
              title={user.name + ' · Settings'}
            >
              <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-[#efe6d4] text-[11px] font-bold text-crm-forest-deep" aria-hidden="true">
                {initials(user.name)}
              </span>
              <span className="hidden whitespace-nowrap text-[12.5px] font-semibold sm:inline">{user.name}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">{children}</main>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title="Sign out of CRM?"
        message="You will need to sign in again with your panel credentials to access the workspace."
        confirmLabel={loggingOut ? 'Signing out…' : 'Sign out'}
        busy={loggingOut}
        onConfirm={() => void handleConfirmLogout()}
        onClose={() => { if (!loggingOut) setLogoutOpen(false); }}
      />
    </div>
  );
}
