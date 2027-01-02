# CRM Feature Gap Analysis

> [!IMPORTANT]
> **Target Project:** `d:\JOB_PROJECTS\aarambika-website` (`src/modules/crm/`). `D:\JOB_PROJECTS\vv-studio-website` has no admin panel.
> **Updated after Phases 1–5 implementation & verification (2027-01-02):** Frontend parity is implemented and verified (`tsc -b && vite build` `EXIT=0`, `oxlint` `0 errors / 27 pre-existing warnings`, Playwright QA `15/15 checks passed`, `0` console/page errors, `0` desktop/mobile overflows). All campaign tests used intercepted/sandbox mocks with zero live Email or WhatsApp broadcasts.

**Status Classifications:**
- **Fully implemented** — Feature works end-to-end with verified parity (or superior target UX).
- **Partially implemented** — Core workflow works, with minor optional/deferred items.
- **Missing** — Intentionally skipped (documented reason) or not present.
- **Implemented but not functional** — Frontend wired, blocked by an external Laravel backend gap/bug.

---

## 1. Master Feature Comparison Matrix (Verified Post-Implementation)

| Module | Source Feature | Target Status | Missing Functionality / Notes | Verified Changes Applied | Priority |
|---|---|---|---|---|---|
| **Auth & Session** | Login (`POST /panel-login`), Logout (`POST /panel-logout`), Forgot Password (`POST /panel-send-password`), `401` auto-sign-out | **Fully implemented** | None (`token_expires_at` enforced on mount + logout `ConfirmDialog`) | Extended `CrmUser` & `loginCrm()` in `crmApi.ts`; added expiry check in `CrmApp.tsx` + logout confirm dialog in `CrmShell.tsx` | Done |
| **Auth & Session** | `GET /panel-fetch-dotenv` startup/login hash | Missing *(Intentionally skipped)* | Confirmed unused by backend API contract; skipped to avoid unnecessary requests/logs | Documented; not added | Low |
| **Security / Crypto** | `crypto-js` AES ID/data encryption (`VITE_SECRET_KEY`) | Missing *(Intentionally skipped)* | Source hardcoded a fallback secret; skipped (not required by Laravel endpoints) | No hardcoded secrets introduced | Low |
| **RBAC & Permissions** | `user_type` (`1`=User, `2`=Admin), `isAdmin`, `canDelete` guards | **Fully implemented** | None | Added `crmAuth.tsx` (`CrmAuthProvider`/`useCrmAuth`), `canAccessCrmRoute()` in `crmNav.ts`, guarded Marketing nav/routes, Enquiry status dropdown & all delete buttons | Done |
| **Channel Permissions** | `isEmail` / `isWhatsApp` flags (`hasEmail`, `hasWhatsApp`) | **Fully implemented** | None | Parsed channel flags in `loginCrm()`, gated Newsletter, Email/WhatsApp Campaigns, Pipelines, Templates, Contacts fields/columns, Enquiries actions, Dashboard cards | Done |
| **Layout & Branding** | Collapsible sidebar (`localStorage`), logout confirm dialog | **Fully implemented** | Botanical Aarambika monogram retained by design | Added desktop collapse toggle (`aarambika_crm_sidebar_collapsed`), tighter `h-8` nav rhythm, logout `ConfirmDialog` in `CrmShell.tsx` | Done |
| **Navigation & Routing** | URL routes & deep links + aliases for all modules | **Fully implemented** | Parameterized Email Campaign detail route added (`/crm/email-campaigns/:id`) | Extended `crmNav.ts` with all 21 routes, `parseEntityId`, legacy aliases (`/crm/emailcampaign`, `/crm/whatsappcampaign`, `/crm/downloads`, etc.) & `canAccessCrmRoute()` | Done |
| **Shared UI Primitives** | `RichTextEditor`, `SearchableSelect`, `MultiSelectChips`, HTML preview, debounce hook | **Fully implemented** | Replaced EOL CKEditor 4 with React 19-compatible TipTap v3 + DOMPurify | Added `CrmRichEditor.tsx` (TipTap v3 + HTML toggle + sanitized preview + sandboxed `<iframe sandbox="">` Desktop/Mobile preview), `SearchableSelect`, `MultiSelectChips`, `useDebouncedValue` in `crmUi.tsx` | Done |
| **Dashboard** | `GET /dashboard` stats (`template_count`, `enquiry_count`, `newsletter_count`) w/ click-through | **Fully implemented** | None (retained full venue overview + charts) | Wired `getDashboardSummary()` in `CrmDashboard.tsx` with Marketing & Inbox pulse strip gated by `isAdmin`/`hasEmail` | Done |
| **Company Profile** | Dedicated `/company` view + Edit modal (`company_website`, `company_about`, logo upload, save) | **Implemented but not functional** *(Backend-blocked)* | Backend returns `404` on `/company` & `/panel-update-company`; Save stays read-only | Wired `GET /getCompany` + added read-only `Website URL` & `About` fields in `CrmSettings.tsx` | Backend |
| **Profile & Password** | `/profile` (mobile/email update + password change) & `/change-password` | **Fully implemented** | None | Already live under `Settings → Profile` & `Settings → Password` (`PUT /panel-update-profile`) | Done |
| **Category** | Full CRUD page (`/category`): list, search, pagination, status tabs, edit, status toggle, soft-deactivate | **Fully implemented** | None | Added `crmContentApi.ts` category methods + `CrmCategories.tsx` (`/crm/categories`) | Done |
| **Blogs Gallery** | `/gallery`: multi-photo batch upload, grid, search, pagination, status filter, view/edit/status/soft-deactivate | **Fully implemented** | None | Added `crmContentApi.ts` gallery methods + `CrmGallery.tsx` (`/crm/gallery`) | Done |
| **Blogs** | List, create/edit, view, rich editor, SEO flags, status toggle, `isAdmin` delete | **Fully implemented** | None | Upgraded `CrmBlogs.tsx` to `CrmRichEditor` (TipTap v3 + HTML mode), sanitized preview via `SanitizedHtml` (DOMPurify XSS check passed), added `isAdmin` delete guard | Done |
| **Client** | `/client`: logo/name CRUD, view modal, edit, status toggle, soft-deactivate | **Fully implemented** | None | Added `crmContentApi.ts` client methods + `CrmClients.tsx` (`/crm/clients`) | Done |
| **FAQ** | `/faq`: grouped Q&As (`pageTwo`), `faq_sort`, `faq_heading`, numeric sub status, `DELETE /faq-sub/{id}`, DnD reorder | **Fully implemented** *(+ DnD)* | None | Added `isAdmin` guard on delete & sub-delete in `CrmFaqs.tsx` | Done |
| **Testimonial** | `/testimonial`: `pageOne`, 1–5 rating, view modal, edit, `testimonial_updated_date`, status toggle | **Fully implemented** | None | Added `isAdmin` guard on delete in `CrmTestimonials.tsx` | Done |
| **Enquiries** | Split-pane inbox, status update, delete, `enquiryFrom` + UTM (`utm_source`, `utm_medium`, `utm_campaign`) | **Fully implemented** *(+ Convert to Booking)* | None | Added `Source:` pill, `Attribution:` UTM strip, UTM search, `isAdmin` status/delete guards, and `hasEmail`/`hasWhatsApp` action gating in `CrmEnquiries.tsx` | Done |
| **Newsletter** | `/newsletter` (`hasEmail`): paginated list, search, copy email, `isAdmin` delete | **Fully implemented** | None | Added `CrmNewsletter.tsx` (`/crm/newsletter`) gated by `hasEmail` & `isAdmin` delete | Done |
| **Groups** | `/group` (`isAdmin`): segment CRUD, search, pagination, status tabs, status toggle, soft-deactivate | **Fully implemented** | None | Added `crmMarketingApi.ts` group methods + `CrmGroups.tsx` (`/crm/groups`) | Done |
| **Contacts** | `/contact` (`isAdmin`): CRUD, multi-group assignment, view modal, channel-aware fields/columns | **Fully implemented** | None | Added `crmMarketingApi.ts` contact methods + `CrmContacts.tsx` (`/crm/contacts`) w/ `MultiSelectChips` | Done |
| **Contact Bulk Import** | Drag-and-drop `.xlsx`/`.xls`/`.csv` upload (max 20 MB) to `POST /contactimport` + Excel template download | **Fully implemented** | Backend `contact_formate.xlsx` path & live import parse pending authenticated staging check | Built `ContactImportModal` inside `CrmContacts.tsx` wired to `importContacts()` & `CONTACT_TEMPLATE_URL` | Done |
| **Holidays** | `/holiday` (`isAdmin`): date/name CRUD, Today/Upcoming/Past badges, period filter, pagination | **Fully implemented** | Visibly linked under Marketing sidebar group (improvement over source) | Added `CrmHolidays.tsx` (`/crm/holidays`) | Done |
| **Message Templates** | `/template` (`isAdmin`): Email HTML + WhatsApp ID, Desktop/Mobile sandboxed preview, status toggle | **Fully implemented** | None | Added `CrmTemplates.tsx` (`/crm/templates`) w/ `CrmRichEditor` + `HtmlTemplatePreview` (`iframe sandbox=""`, `375px` mobile verified) | Done |
| **WhatsApp Pipelines** | `/pipeline` (`isAdmin && hasWhatsApp`): multi-step sequences, template picker, delay `0`=Immediate, DnD reorder, `DELETE /pipeline-deleteSub/{id}` | **Fully implemented** *(+ DnD)* | None | Added `CrmPipelines.tsx` (`/crm/pipelines`) w/ `SearchableSelect`, `moveItem` drag-and-drop + arrow reorder | Done |
| **Email Campaigns** | `/email-campaign` (`isAdmin && hasEmail`): CRUD, subject, template, groups, holiday rule, status, detail view w/ `subs[]` delete | **Fully implemented** *(Sandbox-tested)* | Outbound SMTP dispatch is backend-owned; tested with intercepted mocks (zero live sends) | Added `CrmEmailCampaigns.tsx` + `CrmEmailCampaignDetail` (`/crm/email-campaigns/:id`) | Done |
| **WhatsApp Campaigns** | `/whatsapp-campaign` (`isAdmin && hasWhatsApp`): CRUD, pipeline, groups, holiday rule, status, view modal w/ `subs[]` delete | **Fully implemented** *(Sandbox-tested)* | Outbound WA dispatch is backend-owned; tested with intercepted mocks (zero live sends) | Added `CrmWhatsAppCampaigns.tsx` (`/crm/whatsapp-campaigns`) w/ `WhatsAppCampaignViewModal` & `deleteWhatsAppCampaignSub` | Done |
| **Reports / Downloads** | `/downloads` (`GET /getEnquiryReport`): live on-screen Enquiry Report table, UTM search & CSV export | **Fully implemented** | None (Booking Report tab preserved) | Added `Booking report` / `Enquiry report & downloads` tabs in `CrmReports.tsx` w/ live UTM table & CSV export | Done |
| **Static Page APIs** | `pageOneApi.js` / `pageTwoApi.js` `getByUrl` & `update` | **Partially implemented** | Read-only lists used in FAQs/Testimonials dropdowns; edit UI unused in source too | Kept lean per Ponytail minimalism | Low |
| **Venue Bookings Report** | *(Target-only)* `POST /getBookingReport` | **Implemented but not functional** *(Backend-blocked)* | Live backend throws `500 SQLSTATE[42S22]` (`booking_payment.booking_from_date`); UI falls back cleanly to live bookings | Fallback verified | Backend |
| **Booking Time Delete** | *(Target-only)* `DELETE /delete-booking-time/{id}` | **Implemented but not functional** *(Backend-blocked)* | Live backend throws `500 BookingController::deleteSub()` undefined (no booking delete button by design) | Escalated to backend team | Backend |

### Updated Summary Counts (31 Audited Rows)
- **Fully implemented:** **25** (all core CMS, growth, RBAC, channel gating, shared UI, and marketing/campaign modules)
- **Partially implemented:** **1** (`pageOne`/`pageTwo` update wrappers — unused in source UI too)
- **Implemented but not functional (backend-blocked):** **3** (`Company Profile Save`, `Venue Bookings Report SQL`, `Booking Time Delete`)
- **Missing *(intentionally skipped)*:** **2** (`panel-fetch-dotenv` hash, `crypto-js` client obfuscation — hardcoded source secret avoided)

*Check: 25 + 1 + 3 + 2 = 31 rows.*

---

## 2. Verification Summary (2027-01-02)

- **Build & Typecheck:** `npm run build` (`tsc -b && vite build`) → **`EXIT=0`** (clean bundle, `CrmApp` chunk built, `CrmApp.css` `4.16 kB`)
- **Lint:** `npm run lint` (`oxlint`) → **`0` errors**, `27` pre-existing warnings across `93` files (0 new warnings from all new files)
- **Sitemap Rule:** Confirmed zero sitemap files in `public/` or `dist/`
- **Playwright End-to-End QA (`qa-parity.mjs`, intercepted sandbox mocks — zero live Email/WhatsApp sends):**
  - `all17RoutesLoaded`: **true**
  - `dashboardSummaryWired`: **true**
  - `enquiriesUtmVisible`: **true**
  - `reportsEnquiryTabWorks`: **true**
  - `blogPreviewSanitized`: **true** (`<script>` stripped, `window.__xss` stayed `false`)
  - `blogTipTapWorks`: **true** (`.ProseMirror` + HTML source toggle)
  - `templateMobilePreview`: **true** (`iframe[sandbox=""]`, `templateMobileWidth: 375`)
  - `contactImportModalOpens`: **true**
  - `emailCampaignSubDeleteWorks`: **true** (`DELETE /emailcampaign-deleteSub/301`)
  - `whatsappCampaignSubDeleteWorks`: **true** (`DELETE /whatsappcampaign-deleteSub/501`)
  - `holidayBadgesWork`: **true** (`Today`, `Upcoming`, `Past`)
  - `sidebarCollapseAndLogoutDialog`: **true**
  - `rbacUser1BlocksMarketingAndDelete`: **true** (`userType: 1` redirected from `/crm/email-campaigns`, Marketing section hidden, Delete button hidden)
  - `channelGatingEmailOff`: **true** (`isEmail: false` hid Newsletter & Email campaigns while keeping WhatsApp campaigns)
  - `noSitemapFiles`: **true**
  - `errors`: **`[]`** · `overflows`: **`[]`** (desktop `1440×900`, laptop `1280×720`, mobile `390×844`)

## 3. Remaining External Backend Actions (Laravel Team)
1. Enable a company update endpoint (currently `404` on `/company` and `/panel-update-company`) so `Settings → Venue details` can save edits.
2. Fix `POST /getBookingReport` (`SQLSTATE[42S22]: Unknown column 'booking_from_date' in 'booking_payment'`).
3. Fix `DELETE /delete-booking-time/{id}` (`Call to undefined method BookingController::deleteSub()`).
4. Verify in staging (with non-sending SMTP/WhatsApp credentials): `POST /contactimport` (`upload_file`), `assets/import/contact_formate.xlsx`, and live campaign `subs[]` generation/holiday blackout scheduler.
