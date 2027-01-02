export const CRM_ROUTES = [
  '/crm',
  '/crm/calendar',
  '/crm/bookings',
  '/crm/events-areas',
  '/crm/enquiries',
  '/crm/blogs',
  '/crm/faqs',
  '/crm/testimonials',
  '/crm/reports',
  '/crm/settings',
] as const;

export type CrmStaticRoute = (typeof CRM_ROUTES)[number];
export type CrmRoute = CrmStaticRoute | `/crm/bookings/${number}`;
export type EventsAreasFocus = 'both' | 'functions' | 'halls';
export type CrmNavigate = (to: CrmRoute, options?: { replace?: boolean }) => void;

export function cleanPathname(pathname = window.location.pathname): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

const ROUTE_LABELS: Record<CrmStaticRoute, string> = {
  '/crm': 'Venue overview',
  '/crm/calendar': 'Booking calendar',
  '/crm/bookings': 'Bookings',
  '/crm/events-areas': 'Events & areas',
  '/crm/enquiries': 'Enquiries',
  '/crm/blogs': 'Blogs',
  '/crm/faqs': 'FAQs',
  '/crm/testimonials': 'Testimonials',
  '/crm/reports': 'Reports',
  '/crm/settings': 'Settings',
};

export function parseBookingDetailId(pathname: string): number | null {
  const clean = cleanPathname(pathname);
  const match = clean.match(/^\/crm\/bookings\/(\d+)$/);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export function crmRouteLabel(route: CrmRoute): string {
  if (parseBookingDetailId(route) !== null) return 'Booking details';
  return ROUTE_LABELS[route as CrmStaticRoute] || 'Venue overview';
}

export function resolveCrmRoute(pathname: string): { route: CrmRoute; focus: EventsAreasFocus } {
  const clean = cleanPathname(pathname);
  if (clean === '/crm/halls') return { route: '/crm/events-areas', focus: 'halls' };
  if (clean === '/crm/functions') return { route: '/crm/events-areas', focus: 'functions' };
  const bookingId = parseBookingDetailId(clean);
  if (bookingId !== null) return { route: `/crm/bookings/${bookingId}` as CrmRoute, focus: 'both' };
  if ((CRM_ROUTES as readonly string[]).includes(clean)) {
    return { route: clean as CrmStaticRoute, focus: 'both' };
  }
  return { route: '/crm', focus: 'both' };
}
