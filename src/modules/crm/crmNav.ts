export const CRM_ROUTES = [
  '/crm',
  '/crm/calendar',
  '/crm/bookings',
  '/crm/events-areas',
  '/crm/enquiries',
  '/crm/categories',
  '/crm/gallery',
  '/crm/blogs',
  '/crm/clients',
  '/crm/faqs',
  '/crm/testimonials',
  '/crm/newsletter',
  '/crm/groups',
  '/crm/contacts',
  '/crm/holidays',
  '/crm/templates',
  '/crm/pipelines',
  '/crm/email-campaigns',
  '/crm/whatsapp-campaigns',
  '/crm/reports',
  '/crm/settings',
] as const;

export type CrmStaticRoute = (typeof CRM_ROUTES)[number];
export type CrmRoute =
  | CrmStaticRoute
  | `/crm/bookings/${number}`
  | `/crm/email-campaigns/${number}`;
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
  '/crm/categories': 'Categories',
  '/crm/gallery': 'Blogs gallery',
  '/crm/blogs': 'Blogs',
  '/crm/clients': 'Clients',
  '/crm/faqs': 'FAQs',
  '/crm/testimonials': 'Testimonials',
  '/crm/newsletter': 'Newsletter',
  '/crm/groups': 'Groups',
  '/crm/contacts': 'Contacts',
  '/crm/holidays': 'Holidays',
  '/crm/templates': 'Templates',
  '/crm/pipelines': 'Pipelines',
  '/crm/email-campaigns': 'Email campaigns',
  '/crm/whatsapp-campaigns': 'WhatsApp campaigns',
  '/crm/reports': 'Reports & downloads',
  '/crm/settings': 'Settings',
};

const ROUTE_ALIASES: Record<string, CrmStaticRoute> = {
  '/crm/dashboard': '/crm',
  '/crm/category': '/crm/categories',
  '/crm/blog': '/crm/blogs',
  '/crm/client': '/crm/clients',
  '/crm/faq': '/crm/faqs',
  '/crm/testimonial': '/crm/testimonials',
  '/crm/enquiry': '/crm/enquiries',
  '/crm/group': '/crm/groups',
  '/crm/contact': '/crm/contacts',
  '/crm/holiday': '/crm/holidays',
  '/crm/template': '/crm/templates',
  '/crm/pipeline': '/crm/pipelines',
  '/crm/emailcampaign': '/crm/email-campaigns',
  '/crm/email-campaign': '/crm/email-campaigns',
  '/crm/whatsappcampaign': '/crm/whatsapp-campaigns',
  '/crm/whatsapp-campaign': '/crm/whatsapp-campaigns',
  '/crm/downloads': '/crm/reports',
  '/crm/download': '/crm/reports',
  '/crm/reports/downloads': '/crm/reports',
  '/crm/company': '/crm/settings',
  '/crm/profile': '/crm/settings',
  '/crm/change-password': '/crm/settings',
};

function parseEntityId(pathname: string, base: string): number | null {
  const clean = cleanPathname(pathname);
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = clean.match(new RegExp(`^${escaped}/(\\d+)$`));
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export function parseBookingDetailId(pathname: string): number | null {
  return parseEntityId(pathname, '/crm/bookings');
}

export function parseEmailCampaignDetailId(pathname: string): number | null {
  return (
    parseEntityId(pathname, '/crm/email-campaigns')
    ?? parseEntityId(pathname, '/crm/email-campaign/view')
    ?? parseEntityId(pathname, '/crm/emailcampaign/view')
  );
}

export function crmRouteLabel(route: CrmRoute): string {
  if (parseBookingDetailId(route) !== null) return 'Booking details';
  if (parseEmailCampaignDetailId(route) !== null) return 'Email campaign details';
  return ROUTE_LABELS[route as CrmStaticRoute] || 'Venue overview';
}

export function resolveCrmRoute(pathname: string): { route: CrmRoute; focus: EventsAreasFocus } {
  const clean = cleanPathname(pathname);
  if (clean === '/crm/halls') return { route: '/crm/events-areas', focus: 'halls' };
  if (clean === '/crm/functions') return { route: '/crm/events-areas', focus: 'functions' };

  const bookingId = parseBookingDetailId(clean);
  if (bookingId !== null) return { route: `/crm/bookings/${bookingId}` as CrmRoute, focus: 'both' };

  const emailCampaignId = parseEmailCampaignDetailId(clean);
  if (emailCampaignId !== null) return { route: `/crm/email-campaigns/${emailCampaignId}` as CrmRoute, focus: 'both' };

  if (clean in ROUTE_ALIASES) {
    return { route: ROUTE_ALIASES[clean], focus: 'both' };
  }
  if ((CRM_ROUTES as readonly string[]).includes(clean)) {
    return { route: clean as CrmStaticRoute, focus: 'both' };
  }
  return { route: '/crm', focus: 'both' };
}

export type RouteAccessRequirement = {
  adminOnly?: boolean;
  channel?: 'email' | 'whatsapp' | 'any';
};

const ROUTE_ACCESS: Partial<Record<CrmStaticRoute, RouteAccessRequirement>> = {
  '/crm/newsletter': { channel: 'email' },
  '/crm/groups': { adminOnly: true, channel: 'any' },
  '/crm/contacts': { adminOnly: true, channel: 'any' },
  '/crm/holidays': { adminOnly: true },
  '/crm/templates': { adminOnly: true, channel: 'any' },
  '/crm/pipelines': { adminOnly: true, channel: 'whatsapp' },
  '/crm/email-campaigns': { adminOnly: true, channel: 'email' },
  '/crm/whatsapp-campaigns': { adminOnly: true, channel: 'whatsapp' },
};

export function canAccessCrmRoute(
  route: CrmRoute,
  auth: { isAdmin: boolean; hasEmail: boolean; hasWhatsApp: boolean },
): boolean {
  if (parseEmailCampaignDetailId(route) !== null) {
    return auth.isAdmin && auth.hasEmail;
  }
  const req = ROUTE_ACCESS[route as CrmStaticRoute];
  if (!req) return true;
  if (req.adminOnly && !auth.isAdmin) return false;
  if (req.channel === 'email') return auth.hasEmail;
  if (req.channel === 'whatsapp') return auth.hasWhatsApp;
  if (req.channel === 'any') return auth.hasEmail || auth.hasWhatsApp;
  return true;
}
