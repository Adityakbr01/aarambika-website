import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  checkPanelStatus,
  clearSession,
  getActiveFunctions,
  getActiveHalls,
  getFunctionsPage,
  getHallsPage,
  getStoredUser,
  getToken,
  invalidateBookings,
  logoutCrm,
  setUnauthorizedHandler,
  type CrmUser,
  type FunctionItem,
  type Hall,
} from './crmApi';
import {
  canAccessCrmRoute,
  cleanPathname,
  crmRouteLabel,
  parseBookingDetailId,
  parseEmailCampaignDetailId,
  resolveCrmRoute,
  type CrmNavigate,
  type CrmRoute,
  type EventsAreasFocus,
} from './crmNav';
import { CrmAuthProvider } from './crmAuth';
import './crm.css';
import { ToastProvider, useToast } from './crmUi';
import CrmLogin from './CrmLogin';
import CrmShell from './CrmShell';
import CrmDashboard from './CrmDashboard';
import CrmCalendar from './CrmCalendar';
import CrmBookings, { BookingFormModal, type BookingPrefill } from './CrmBookings';
import CrmBookingDetail from './CrmBookingDetail';
import CrmCatalog from './CrmCatalog';
import CrmCategories from './CrmCategories';
import CrmGallery from './CrmGallery';
import CrmClients from './CrmClients';
import CrmNewsletter from './CrmNewsletter';
import CrmGroups from './CrmGroups';
import CrmContacts from './CrmContacts';
import CrmHolidays from './CrmHolidays';
import CrmTemplates from './CrmTemplates';
import CrmPipelines from './CrmPipelines';
import CrmEmailCampaigns, { CrmEmailCampaignDetail } from './CrmEmailCampaigns';
import CrmWhatsAppCampaigns from './CrmWhatsAppCampaigns';
import CrmEnquiries from './CrmEnquiries';
import CrmBlogs from './CrmBlogs';
import CrmFaqs from './CrmFaqs';
import CrmTestimonials from './CrmTestimonials';
import CrmReports from './CrmReports';
import CrmSettings from './CrmSettings';

function CrmWorkspace() {
  const { notify } = useToast();
  const [token, setToken] = useState(() => getToken());
  const [user, setUser] = useState<CrmUser | null>(() => getStoredUser());
  const [navState, setNavState] = useState<{ route: CrmRoute; focus: EventsAreasFocus }>(
    () => resolveCrmRoute(window.location.pathname),
  );
  const { route, focus } = navState;
  const [newBookingModal, setNewBookingModal] = useState<{ prefill?: BookingPrefill } | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [catalogOptions, setCatalogOptions] = useState<{
    activeFunctions: FunctionItem[];
    activeHalls: Hall[];
    allFunctions: FunctionItem[];
    allHalls: Hall[];
  }>({ activeFunctions: [], activeHalls: [], allFunctions: [], allHalls: [] });

  /* Capture dynamic backend image_url bases once on mount. */
  useEffect(() => {
    void checkPanelStatus();
  }, []);

  /* CRM scrollbars + route-scoped theme tokens. */
  useEffect(() => {
    document.documentElement.classList.add('crm-root');
    return () => document.documentElement.classList.remove('crm-root');
  }, []);

  /* Load catalog options whenever the global new booking modal opens. */
  useEffect(() => {
    if (!token || !newBookingModal) return;
    let active = true;
    Promise.allSettled([
      getActiveFunctions(),
      getActiveHalls(),
      getFunctionsPage({ perPage: 100 }),
      getHallsPage({ perPage: 100 }),
    ]).then(([activeFn, activeHall, allFn, allHall]) => {
      if (!active) return;
      setCatalogOptions({
        activeFunctions: activeFn.status === 'fulfilled' ? activeFn.value : [],
        activeHalls: activeHall.status === 'fulfilled' ? activeHall.value : [],
        allFunctions: allFn.status === 'fulfilled' ? allFn.value.items : [],
        allHalls: allHall.status === 'fulfilled' ? allHall.value.items : [],
      });
    });
    return () => { active = false; };
  }, [token, newBookingModal]);

  /* Enforce RBAC & channel permissions when resolving route. */
  const authSnapshot = useMemo(() => {
    const rawRole = user?.role !== undefined ? Number(user.role) : NaN;
    const userType = typeof user?.userType === 'number' && Number.isFinite(user.userType)
      ? user.userType
      : (Number.isFinite(rawRole) && rawRole > 0 ? rawRole : 2);
    return {
      isAdmin: userType >= 2,
      hasEmail: user?.isEmail !== undefined ? user.isEmail : true,
      hasWhatsApp: user?.isWhatsApp !== undefined ? user.isWhatsApp : true,
    };
  }, [user?.userType, user?.role, user?.isEmail, user?.isWhatsApp]);

  /* Reject expired stored tokens returned with token_expires_at. */
  useEffect(() => {
    if (!token || !user?.tokenExpiresAt) return;
    const expiresAt = Date.parse(user.tokenExpiresAt);
    if (Number.isFinite(expiresAt) && Date.now() >= expiresAt) {
      clearSession();
      setToken('');
      setUser(null);
      notify('Your session has expired. Please sign in again.', 'error');
    }
  }, [token, user?.tokenExpiresAt, notify]);

  /* Sync History API router with browser back/forward navigation. */
  useEffect(() => {
    const onPopState = () => {
      const clean = cleanPathname(window.location.pathname);
      const resolved = resolveCrmRoute(window.location.pathname);
      const allowed = canAccessCrmRoute(resolved.route, authSnapshot);
      const target = allowed ? resolved.route : '/crm';
      if (clean !== target) window.history.replaceState(null, '', target);
      setNavState({ route: target, focus: allowed ? resolved.focus : 'both' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [authSnapshot]);

  /* Normalize unknown or alias paths (e.g. /crm/halls -> /crm/events-areas). */
  useEffect(() => {
    const clean = cleanPathname(window.location.pathname);
    const resolved = resolveCrmRoute(window.location.pathname);
    const allowed = canAccessCrmRoute(resolved.route, authSnapshot);
    const target = allowed ? resolved.route : '/crm';
    if (clean !== target) window.history.replaceState(null, '', target);
    setNavState({ route: target, focus: allowed ? resolved.focus : 'both' });
  }, [token, authSnapshot]);

  useEffect(() => {
    document.title = !token
      ? 'Sign in · Aarambika CRM'
      : crmRouteLabel(route) + ' · Aarambika CRM';
  }, [route, token]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!getToken()) return;
      clearSession();
      setToken('');
      setUser(null);
      notify('Your session has expired. Please sign in again.', 'error');
    });
    return () => setUnauthorizedHandler(null);
  }, [notify]);

  const navigate = useCallback<CrmNavigate>((to, options) => {
    const safeTarget = canAccessCrmRoute(to, authSnapshot) ? to : '/crm';
    const current = cleanPathname(window.location.pathname);
    if (options?.replace) window.history.replaceState(null, '', safeTarget);
    else if (current !== safeTarget) window.history.pushState(null, '', safeTarget);
    setNavState({ route: safeTarget, focus: 'both' });
  }, [authSnapshot]);

  const handleLoggedIn = useCallback((result: { token: string; user: CrmUser }) => {
    setToken(result.token);
    setUser(result.user);
    const clean = cleanPathname(window.location.pathname);
    const resolved = resolveCrmRoute(window.location.pathname);
    if (clean !== resolved.route) window.history.replaceState(null, '', resolved.route);
    setNavState(resolved);
    notify('Welcome back, ' + result.user.name + '.', 'success');
  }, [notify]);

  const handleLogout = useCallback(async () => {
    await logoutCrm();
    setToken('');
    setUser(null);
    setNewBookingModal(null);
    notify('You have been signed out.', 'info');
  }, [notify]);

  const openNewBooking = useCallback((prefill?: BookingPrefill) => {
    setNewBookingModal({ prefill });
  }, []);

  const handleGlobalBookingSaved = useCallback(() => {
    setNewBookingModal(null);
    invalidateBookings();
    setRefreshNonce(n => n + 1);
  }, []);

  if (!token) return <CrmLogin onLoggedIn={handleLoggedIn} />;

  const detailBookingId = parseBookingDetailId(route);
  const detailEmailCampaignId = parseEmailCampaignDetailId(route);
  let content: ReactNode;

  if (detailBookingId !== null) {
    content = (
      <CrmBookingDetail
        key={'booking-' + detailBookingId + '-' + refreshNonce}
        bookingId={detailBookingId}
        navigate={navigate}
        onChanged={() => {
          invalidateBookings();
          setRefreshNonce(n => n + 1);
        }}
      />
    );
  } else if (detailEmailCampaignId !== null) {
    content = <CrmEmailCampaignDetail key={'email-camp-' + detailEmailCampaignId} campaignId={detailEmailCampaignId} navigate={navigate} />;
  } else {
    switch (route) {
      case '/crm/calendar':
        content = (
          <CrmCalendar
            key={'calendar-' + refreshNonce}
            navigate={navigate}
            onNewBooking={openNewBooking}
          />
        );
        break;
      case '/crm/bookings':
        content = (
          <CrmBookings
            refreshNonce={refreshNonce}
            navigate={navigate}
            onNewBooking={() => openNewBooking()}
          />
        );
        break;
      case '/crm/events-areas':
        content = <CrmCatalog key={'events-areas-' + focus} focus={focus} />;
        break;
      case '/crm/enquiries':
        content = (
          <CrmEnquiries
            onConvertToBooking={prefill => openNewBooking(prefill)}
          />
        );
        break;
      case '/crm/categories':
        content = <CrmCategories />;
        break;
      case '/crm/gallery':
        content = <CrmGallery />;
        break;
      case '/crm/blogs':
        content = <CrmBlogs />;
        break;
      case '/crm/clients':
        content = <CrmClients />;
        break;
      case '/crm/faqs':
        content = <CrmFaqs />;
        break;
      case '/crm/testimonials':
        content = <CrmTestimonials />;
        break;
      case '/crm/newsletter':
        content = <CrmNewsletter />;
        break;
      case '/crm/groups':
        content = <CrmGroups />;
        break;
      case '/crm/contacts':
        content = <CrmContacts />;
        break;
      case '/crm/holidays':
        content = <CrmHolidays />;
        break;
      case '/crm/templates':
        content = <CrmTemplates />;
        break;
      case '/crm/pipelines':
        content = <CrmPipelines />;
        break;
      case '/crm/email-campaigns':
        content = <CrmEmailCampaigns navigate={navigate} />;
        break;
      case '/crm/whatsapp-campaigns':
        content = <CrmWhatsAppCampaigns />;
        break;
      case '/crm/reports':
        content = <CrmReports />;
        break;
      case '/crm/settings':
        content = <CrmSettings user={user ?? { name: 'Administrator' }} onUserChange={setUser} />;
        break;
      case '/crm':
      default:
        content = (
          <CrmDashboard
            key={'overview-' + refreshNonce}
            navigate={navigate}
            onNewBooking={() => openNewBooking()}
          />
        );
        break;
    }
  }

  const resolvedUser = user ?? { name: 'Administrator' };

  return (
    <CrmAuthProvider user={resolvedUser}>
      <CrmShell
        route={route}
        navigate={navigate}
        user={resolvedUser}
        onLogout={handleLogout}
        onNewBooking={() => openNewBooking()}
      >
        {content}
        {newBookingModal && (
          <BookingFormModal
            bookingId="new"
            prefill={newBookingModal.prefill}
            activeFunctions={catalogOptions.activeFunctions}
            activeHalls={catalogOptions.activeHalls}
            allFunctions={catalogOptions.allFunctions}
            allHalls={catalogOptions.allHalls}
            onClose={() => setNewBookingModal(null)}
            onSaved={handleGlobalBookingSaved}
          />
        )}
      </CrmShell>
    </CrmAuthProvider>
  );
}

export default function CrmApp() {
  return (
    <ToastProvider>
      <CrmWorkspace />
    </ToastProvider>
  );
}
