import { useCallback, useEffect, useState, type ReactNode } from 'react';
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
  cleanPathname,
  crmRouteLabel,
  parseBookingDetailId,
  resolveCrmRoute,
  type CrmNavigate,
  type CrmRoute,
  type EventsAreasFocus,
} from './crmNav';
import './crm.css';
import { ToastProvider, useToast } from './crmUi';
import CrmLogin from './CrmLogin';
import CrmShell from './CrmShell';
import CrmDashboard from './CrmDashboard';
import CrmCalendar from './CrmCalendar';
import CrmBookings, { BookingFormModal, type BookingPrefill } from './CrmBookings';
import CrmBookingDetail from './CrmBookingDetail';
import CrmCatalog from './CrmCatalog';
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

  /* Sync History API router with browser back/forward navigation. */
  useEffect(() => {
    const onPopState = () => {
      const clean = cleanPathname(window.location.pathname);
      const resolved = resolveCrmRoute(window.location.pathname);
      if (clean !== resolved.route) window.history.replaceState(null, '', resolved.route);
      setNavState(resolved);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  /* Normalize unknown or alias paths (e.g. /crm/halls -> /crm/events-areas). */
  useEffect(() => {
    const clean = cleanPathname(window.location.pathname);
    const resolved = resolveCrmRoute(window.location.pathname);
    if (clean !== resolved.route) window.history.replaceState(null, '', resolved.route);
    setNavState(resolved);
  }, [token]);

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
    const current = cleanPathname(window.location.pathname);
    if (options?.replace) window.history.replaceState(null, '', to);
    else if (current !== to) window.history.pushState(null, '', to);
    setNavState({ route: to, focus: 'both' });
  }, []);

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
      case '/crm/blogs':
        content = <CrmBlogs />;
        break;
      case '/crm/faqs':
        content = <CrmFaqs />;
        break;
      case '/crm/testimonials':
        content = <CrmTestimonials />;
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

  return (
    <CrmShell
      route={route}
      navigate={navigate}
      user={user ?? { name: 'Administrator' }}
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
  );
}

export default function CrmApp() {
  return (
    <ToastProvider>
      <CrmWorkspace />
    </ToastProvider>
  );
}
