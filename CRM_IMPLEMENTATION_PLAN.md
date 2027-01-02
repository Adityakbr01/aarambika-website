# CRM Implementation Plan

> [!IMPORTANT]
> **Approval Gate:** This document is a roadmap only. **Do not begin implementation until the audit, gap analysis, and target repository (`d:\JOB_PROJECTS\aarambika-website`) are reviewed and approved.** Never modify `D:\JOB_PROJECTS\vv-studio-crm`.

**Goal:** Achieve 100% verified functional feature parity with `vv-studio-crm` inside `d:\JOB_PROJECTS\aarambika-website/src/modules/crm/`, preserving the Aarambika botanical forest/cream/gold Tailwind v4 design system, TypeScript strictness, API-data-only skeleton loaders, Lucide icons, and all existing venue-operations modules.

---

## Non-Negotiable Guardrails
- **Source read-only:** Zero edits to `D:\JOB_PROJECTS\vv-studio-crm`.
- **Preserve working features:** Keep `Overview`, `Calendar`, `Bookings` (no booking delete button; comma-separated `booking_hall_ids`; string `booking_function_id`; required `booking_no_of_people`), `Events & areas` (drag-and-drop gallery reorder), `Booking Reports`, `Blogs`, `FAQs`, `Testimonials`, `Enquiries` (Convert to Booking), `Settings`, and the public website (`/`).
- **No frontend sitemap:** Backend `/getSitemap` remains the sole source.
- **No mock data or fake actions:** Every view binds to real `https://aarambika.com/crmapi/public/api` endpoints. If a backend endpoint is unavailable (e.g., company update), display an honest read-only/blocked status.
- **Safe testing:** **Never send real Email or WhatsApp campaigns** during testing. Use sandbox/test credentials, mock/intercepted dispatch or `Hold`/`Pending` states with test-only contact records, and clean up created test records.
- **Secrets hygiene:** Never commit credentials, tokens, or fallback encryption keys. Add `.env.example` documenting `VITE_API_BASE_URL` (no secrets).
- **Git hygiene:** Do not run `git commit` or `git push` automatically.
- **Architecture & Ponytail minimalism:** Extend existing `crmApi.ts`, `crmNav.ts`, `crmUi.tsx`, `crmUtils.ts`, and `CrmShell.tsx`. Split new API modules cleanly only when `crmApi.ts` (currently 1,565 lines) would become unwieldy — e.g., `crmMarketingApi.ts` and `crmContentApi.ts` (re-using `crmRequest()`).

---

## Phase 0 — Pre-Implementation Decisions & Backend Checks
Before writing code, confirm:
1. **Target repo confirmation:** `d:\JOB_PROJECTS\aarambika-website` is the sole target (since `vv-studio-website` has no admin panel).
2. **Rich Text Editor choice:** Recommend installing a maintained, React 19-compatible editor (e.g., TipTap with starter-kit, link, image, table, text-align, color, source HTML toggle) + **DOMPurify** for safe HTML preview, instead of EOL `ckeditor4-react`. Confirm if CKEditor 4 is strictly required by existing email template markup.
3. **Crypto / `panel-fetch-dotenv`:** Confirm whether URL ID encryption (`crypto-js` + `VITE_SECRET_KEY`) is actually required by any backend API contract or was only client-side obfuscation in `vv-studio-crm`.
4. **Backend sandbox & defect tickets** (coordinate with Laravel team):
   - Add company update route (currently `404` on `/company` & `/panel-update-company`).
   - Fix `POST /getBookingReport` (`500 SQLSTATE[42S22]` on `booking_payment.booking_from_date`).
   - Fix `DELETE /delete-booking-time/{id}` (`500 BookingController::deleteSub()` undefined).
   - Confirm `POST /contactimport` field name (`upload_file`) and whether `https://aarambika.com/crmapi/public/assets/import/contact_formate.xlsx` exists.
   - Confirm sandbox mode / disabled outbound SMTP & WhatsApp providers on staging/test accounts before testing campaigns.

---

## Phase 1 — Foundation: Auth/RBAC, Channel Flags, Routing & Shared Controls
**Estimated effort:** Small–Medium

### Files to Modify / Create
- `src/modules/crm/crmApi.ts`
  - Export `crmRequest()` helper (or keep in shared `crmClient.ts` if splitting marketing APIs) so new modules reuse envelope error normalization + `401` handling without duplicating code.
  - Extend `CrmUser` to capture `userType` (`1` = User, `2` = Admin, default `2`), `isEmail: boolean`, `isWhatsApp: boolean`, `tokenExpiresAt?: string`. Do **not** log login payloads or secrets.
  - Add `fetchPanelDotenv()` only if required by Phase 0 decision.
- `src/modules/crm/crmAuth.tsx` *(or inside `CrmApp.tsx` context)*
  - Provide `useCrmAuth()` exposing `{ user, userType, isAdmin, isUser, canDelete, hasEmail, hasWhatsApp }` across all CRM views.
  - Add token expiry check on mount/request if `token_expires_at` is returned.
- `src/modules/crm/crmNav.ts`
  - Add routes:
    - Content: `/crm/categories`, `/crm/gallery`, `/crm/clients`, `/crm/newsletter` (plus optional `/crm/blogs/new`, `/crm/blogs/:id`)
    - Marketing: `/crm/groups`, `/crm/contacts`, `/crm/holidays`, `/crm/templates`, `/crm/pipelines`, `/crm/email-campaigns`, `/crm/email-campaigns/:id`, `/crm/whatsapp-campaigns`
    - Aliases: `/crm/emailcampaign` → `/crm/email-campaigns`, `/crm/whatsappcampaign` → `/crm/whatsapp-campaigns`, `/crm/downloads` → `/crm/reports`
  - Update `resolveCrmRoute()` & `crmRouteLabel()` with clean parameterized route parsing (generalize `parseBookingDetailId` → `parseEntityId(pathname, prefix)`).
- `src/modules/crm/CrmShell.tsx`
  - Expand `NAV_GROUPS` with `Content` (`Categories`, `Gallery`, `Blogs`, `Clients`, `FAQs`, `Testimonials`, `Newsletter` gated by `hasEmail`) and new `Marketing` group (visible only when `isAdmin && (hasEmail || hasWhatsApp)`): `Groups`, `Contacts`, `Holidays`, `Templates`, `Pipelines` (`hasWhatsApp`), `Email campaigns` (`hasEmail`), `WhatsApp campaigns` (`hasWhatsApp`).
  - Optional: desktop sidebar collapse rail persisted in `localStorage`, dynamic company short name/favicon sync from `getCompanySettings()`, and `ConfirmDialog` on Sign out.
- `src/modules/crm/crmUi.tsx`
  - Add reusable `SearchableSelect` & `MultiSelectChips` (keyboard accessible, matching `crm-*` tokens, used by Contacts, Email Campaigns, WhatsApp Campaigns, Templates, Pipelines).
  - Add `RichTextEditor` (chosen in Phase 0) + safe `HtmlPreview` component (DOMPurify for Blog preview; sandboxed `<iframe srcDoc>` with Desktop/Mobile toggle for Email Templates).
  - Add `useDebouncedValue()` hook in `crmUtils.ts` (350ms, reusable across all new list views).
  - Apply `isAdmin` (`canDelete`) guards to existing delete buttons in `CrmBlogs.tsx`, `CrmFaqs.tsx` (incl. sub-delete), `CrmTestimonials.tsx`, and `CrmEnquiries.tsx` (incl. status select).
- `.env.example` (no secrets — document `VITE_API_BASE_URL`).

**Exit criteria:** `tsc -b`, `npm run lint`, `npm run build` pass; unauthorized `user_type === 1` mock state hides Marketing nav/routes & delete buttons; `hasEmail=false` / `hasWhatsApp=false` hide channel-specific controls cleanly.

---

## Phase 2 — Content & Growth Parity (Categories, Gallery, Clients, Newsletter, Enquiries UTM, Reports, Dashboard)
**Estimated effort:** Medium

1. **API layer (`src/modules/crm/crmContentApi.ts` or extend `crmApi.ts`)**
   - `category`: `getCategoriesPage`, `getCategory`, `createCategory`, `updateCategory`, `updateCategoryStatus`, `deleteCategory` (w/ deactivate fallback on `500`/`destroy`).
   - `gallery`: `getGalleriesPage`, `getGallery`, `getActiveGalleries`, `createGallery`, `updateGallery`, `updateGalleryStatus`, `deleteGallery` (w/ deactivate fallback).
   - `client`: `getClientsPage`, `getClient`, `createClient`, `updateClient`, `updateClientStatus`, `deleteClient` (w/ deactivate fallback).
   - `newsletter`: `getNewslettersPage`, `deleteNewsletter`.
2. **Pages (matching Aarambika `tw.*` layout + `LoadingState` skeletons)**
   - `CrmCategories.tsx` (`/crm/categories`): Search, status tabs (`All`/`Active`/`Inactive`), pagination, create/edit modal, status toggle, soft-deactivate/delete.
   - `CrmGallery.tsx` (`/crm/gallery`): Grid cards, multi-photo batch upload queue with progress, view/lightbox modal, replace image modal, status toggle, delete w/ deactivate fallback.
   - `CrmClients.tsx` (`/crm/clients`): Brand logo grid/table, image upload preview, view modal, edit modal, status toggle, delete w/ deactivate fallback.
   - `CrmNewsletter.tsx` (`/crm/newsletter`, gated by `hasEmail`): Paginated subscriber list, search, one-click copy email, `isAdmin`-gated delete.
3. **Existing page upgrades**
   - `CrmBlogs.tsx`: Swap `<textarea>` HTML wrap bar for the new `RichTextEditor`, sanitize HTML preview with DOMPurify, add `isAdmin` delete guard, add category filter/deep links if desired.
   - `CrmEnquiries.tsx`: Surface `enquiryFrom` badge and UTM attribution (`utm_source`, `utm_medium`, `utm_campaign`) in detail pane and search; gate contact actions by `hasEmail`/`hasWhatsApp` and delete/status by `isAdmin`.
   - `CrmReports.tsx`: Add underlined tab switcher: **`Bookings`** (existing report + charts + CSV) and **`Enquiries`** (live `GET /getEnquiryReport` table with search incl. UTM, refresh, status badges, and CSV export containing `enquiryFrom` + `utm_source`/`utm_medium`/`utm_campaign`).
   - `CrmDashboard.tsx`: Wire the already-exported `getDashboardSummary()` (`GET /dashboard`) to render a compact **Marketing & Inbox** strip (`Templates` if `isAdmin`, `Enquiries`, `Newsletter` if `hasEmail`) linking straight to `/crm/templates`, `/crm/enquiries`, `/crm/newsletter`.
   - `CrmSettings.tsx`: Add `company_website` & `company_about` read-only display fields alongside existing `GET /getCompany` fields; enable Save only once backend update endpoint is confirmed live.

**Exit criteria:** All Content pages load real API data, pass reversible CRUD checks on live/test backend (no lingering test data), handle empty/error/loading states cleanly with skeletons, and pass responsive checks.

---

## Phase 3 — Marketing Foundation (Groups, Contacts + Bulk Import, Holidays, Templates)
**Estimated effort:** Medium–Large

1. **API layer (`src/modules/crm/crmMarketingApi.ts`)**
   - `group`: `getGroupsPage`, `getGroup`, `getActiveGroups`, `createGroup`, `updateGroup`, `updateGroupStatus`, `deleteGroup` (deactivate fallback).
   - `contact`: `getContactsPage`, `getContact`, `createContact` (JSON w/ `group_ids: number[]`), `updateContact` (JSON + `_method=PUT` fallback), `updateContactStatus`, `importContacts` (`FormData` `upload_file`), `deleteContact`, plus `CONTACT_TEMPLATE_URL`.
   - `holiday`: `getHolidaysPage`, `getHoliday`, `createHoliday`, `updateHoliday` (w/ POST+DELETE fallback if backend omits `update()`), `deleteHoliday`.
   - `template`: `getTemplatesPage`, `getTemplate`, `getActiveTemplates(type)`, `createTemplate`, `updateTemplate`, `updateTemplateStatus`, `deleteTemplate` (deactivate fallback). Handle exact Email (`template_id = template_name`, `template_url`, `template_design`) vs WhatsApp (external `template_id`, empty `template_url`/`template_design`) rules.
2. **Pages**
   - `CrmGroups.tsx` (`/crm/groups`): Search, status tabs, pagination, create/edit modal, status toggle, delete w/ deactivate fallback.
   - `CrmContacts.tsx` (`/crm/contacts`): Search, status tabs, pagination, create/edit modal with `MultiSelectChips` for `group_ids` (at least 1 required), channel-aware email/mobile fields & validation (`hasEmail`/`hasWhatsApp`), view modal, **drag-and-drop `ContactImportModal`** (`.xlsx`/`.xls`/`.csv`, 20 MB limit, sample template download link + clear server validation errors).
   - `CrmHolidays.tsx` (`/crm/holidays`): Search, period filter (`All`/`Upcoming`/`Past`), Today/Upcoming/Past badges, day-of-week column, pagination, create/edit modal, delete confirmation. *(Visibly linked in Marketing sidebar so admins can actually discover it!)*
   - `CrmTemplates.tsx` (`/crm/templates`): Type filter (`All`/`Email`/`WhatsApp` gated by channel flags), search, pagination, create/edit modal/view using `RichTextEditor` for Email HTML & `TemplatePreviewModal` with **Desktop / Mobile toggle** inside sandboxed `<iframe srcDoc>`.

**Exit criteria:** Groups → Contacts (manual + sample Excel format check in test env) → Holidays → Email & WhatsApp Templates all work end-to-end against live/staging API with zero regressions and clean TypeScript builds.

---

## Phase 4 — Automation & Campaigns (Pipelines, Email Campaigns, WhatsApp Campaigns)
**Estimated effort:** Large

> [!CAUTION]
> **Campaign Safety Rule:** Before submitting any campaign create/update/status test, verify the target environment has outbound SMTP/WhatsApp dispatch disabled (or intercept `POST`/`PATCH` in automated tests / use `Hold` status with a single internal test contact). **Never trigger live broadcasts to real customer groups.**

1. **API layer (extend `src/modules/crm/crmMarketingApi.ts`)**
   - `pipeline`: `getPipelinesPage`, `getPipeline`, `getActivePipelines`, `createPipeline` (JSON), `updatePipeline` (JSON), `updatePipelineStatus`, `deletePipelineSub`, `deletePipeline` (deactivate fallback).
   - `emailCampaign`: `getEmailCampaignsPage`, `getEmailCampaign`, `createEmailCampaign`, `updateEmailCampaign`, `updateEmailCampaignStatus` (`Pending`/`Sent`/`Hold`), `deleteEmailCampaign` (Hold fallback), `deleteEmailCampaignSub`.
   - `whatsappCampaign`: `getWhatsAppCampaignsPage`, `getWhatsAppCampaign`, `createWhatsAppCampaign`, `updateWhatsAppCampaign` (match JSON `groupArr` + FormData fallback), `updateWhatsAppCampaignStatus` (`Pending`/`Sent`/`Hold`), `deleteWhatsAppCampaign` (Hold fallback), `deleteWhatsAppCampaignSub`.
2. **Pages**
   - `CrmPipelines.tsx` (`/crm/pipelines`, gated by `isAdmin && hasWhatsApp`): Multi-step drip sequence builder (`pipeline_sub_name`, active WhatsApp template picker, integer delay `0` = immediate, step status toggle, `DELETE /pipeline-deleteSub/{id}`, optional `moveItem` drag-and-drop reordering), view modal summarizing timeline steps, status toggle, delete w/ deactivate fallback.
   - `CrmEmailCampaigns.tsx` (`/crm/email-campaigns` + `/crm/email-campaigns/:id`, gated by `isAdmin && hasEmail`): Status filter tabs (`All`/`Pending`/`Sent`/`Hold`), search, pagination, create/edit form (name, subject, active Email template picker, date, multi-group `MultiSelectChips`, Pause on Holidays toggle, status), dedicated detail route showing assigned groups/template/holiday rule + **recipient execution `subs[]` table with individual recipient removal (`DELETE /emailcampaign-deleteSub/{id}`)**, inline status dropdown, delete w/ Hold fallback.
   - `CrmWhatsAppCampaigns.tsx` (`/crm/whatsapp-campaigns` + optional detail modal/route, gated by `isAdmin && hasWhatsApp`): Status filter tabs (`All`/`Pending`/`Sent`/`Hold`), search, pagination, create/edit modal (name, active Pipeline picker, date, multi-group `MultiSelectChips`, Pause on Holidays toggle, status), view modal/detail showing pipeline, groups, holiday rule, and **recipient `subs[]` removal via `DELETE /whatsappcampaign-deleteSub/{id}`**, inline status dropdown, delete w/ Hold fallback.

**Exit criteria:** Pipelines link active WhatsApp templates; Email Campaigns link active Email templates + Groups + Holidays; WhatsApp Campaigns link active Pipelines + Groups + Holidays; sub-recipient deletion tested cleanly in sandbox.

---

## Phase 5 — Verification, Visual QA & Parity Sign-Off
1. **Static verification:**
   - `npx tsc -b` (0 errors)
   - `npm run lint` (`oxlint` — 0 errors, no new warnings)
   - `npm run build` (clean production build, confirm zero sitemap files in `public/`/`dist/`)
2. **Automated / Browser QA (`chrome-devtools` / Playwright):**
   - Desktop (`1440×900`), laptop (`1280×720`), and mobile (`390×844`) visual sweep of every CRM route.
   - Verify no console errors, no broken images, no horizontal overflow, proper focus rings, API-data-only skeletons, and `crm-*` visual consistency.
   - Verify RBAC/permission matrix (`user_type: 1` vs `2`, `isEmail: No`, `isWhatsApp: No`).
   - Verify reversible CRUD flows for Categories, Gallery, Clients, Newsletter, Groups, Contacts (+ import error handling), Holidays, Templates (Desktop/Mobile preview), Pipelines (+ step delete), and Email/WhatsApp Campaigns (sandbox / `Hold` only — **zero live sends**).
   - Verify zero regressions on existing Venue routes (`Overview`, `Calendar`, `Bookings`, `Events & areas`, `Enquiries` Convert to Booking, `FAQs` DnD, `Testimonials`, `Settings`, public site `/`).
3. **Update `CRM_FEATURE_GAP_ANALYSIS.md`:** Flip every verified item to `Fully implemented` (or explicitly flag any remaining backend-owned blockers) and record test evidence.
4. **Update `walkthrough.md`** (optional artifact) with screenshots and exact pass/fail results.
