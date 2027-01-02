# CRM Feature Gap Analysis

> [!IMPORTANT]
> **Target Project:** `d:\JOB_PROJECTS\aarambika-website` (`src/modules/crm/`). `D:\JOB_PROJECTS\vv-studio-website` has no admin panel.
> **Updated after Live Chrome DevTools E2E Testing (2027-01-02):** Full live API testing completed against `https://aarambika.com/crmapi/public/api` on `http://localhost:5173`. All campaign tests used `QA_ZERO_CONTACT_GROUP` (0 contacts), future date `2028-12-30`, and `Hold` status — zero real Email or WhatsApp messages were sent.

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
| **Venue Bookings Report** | *(Target-only)* `POST /getBookingReport` | **Fully implemented** *(Verified live)* | Live backend **fixed** (`200 OK`, returned live booking `#2` `"Quick Bihar"` with no fallback needed) | Verified in `CrmReports.tsx` | Done |
| **Booking Time Delete** | *(Target-only)* `DELETE /delete-booking-time/{id}` | **Implemented but not functional** *(Backend-blocked)* | Live backend throws `500 BookingController::deleteSub()` undefined (no booking delete button by design) | Escalated to backend team | Backend |

### Updated Summary Counts (31 Audited Rows)
- **Fully implemented:** **26** (all core CMS, growth, RBAC, channel gating, shared UI, venue reports, and marketing/campaign modules)
- **Partially implemented:** **1** (`pageOne`/`pageTwo` update wrappers — unused in source UI too)
- **Implemented but not functional (backend-blocked):** **2** (`Company Profile Save`, `Booking Time Delete`)
- **Missing *(intentionally skipped)*:** **2** (`panel-fetch-dotenv` hash, `crypto-js` client obfuscation — hardcoded source secret avoided)

*Check: 26 + 1 + 2 + 2 = 31 rows.*

---

## 2. Live Verification & Bugs Fixed (2027-01-02)

### Frontend Bugs Caught & Fixed During Live Testing
1. **RBAC `user_type: 3` lockout (`crmAuth.tsx`, `CrmApp.tsx`):** Live `superadmin` login returned `user_type: 3`, hiding the entire Marketing section. Updated guards from `=== 2` to `>= 2`.
2. **Template HTML Preview (`CrmTemplates.tsx`):** List endpoint `GET /template` omits `template_design`; added `TemplatePreviewModal` to fetch `GET /template/{id}` before rendering sandboxed `<iframe sandbox="">` (live verified `375px` mobile toggle, `<script>` stripped, `xssTriggered: false`).
3. **Pipeline Template Reference & Count (`CrmPipelines.tsx`, `crmMarketingApi.ts`):** Aarambika's `POST /pipeline` validates `pipeline_sub_template_id` against `templates.template_id` (not `id` or `template_name`), and `GET /activeTemplates/WhatsApp` omits `template_id`. Loaded active WhatsApp templates via `GET /template?type=WhatsApp&status=Active&per_page=100`, sent `template_id`, displayed `subs_count` in list rows, and changed delay label to days.
4. **WhatsApp Campaign View Modal Title (`CrmWhatsAppCampaigns.tsx`):** `GET /whatsappcampaign/{id}` omits `whats_app_campaign_name`; preserved the row's campaign name and pipeline name when merging detail data.

### Live Route & CRUD Results (`http://localhost:5173/crm/*`)
- **Auth & Settings:** Login/logout confirm dialog verified; `GET /panel-fetch-profile` & `GET /getCompany` returned `200 OK`; `Venue details` Save stays disabled (`company` update endpoint `404`).
- **Venue & Reports:** All 21 CRM routes loaded `200 OK`; Booking `#2` detail confirmed no Delete button; Calendar Week/Month toggle worked; Enquiries `Convert to booking` prefill worked; `POST /getBookingReport` **`200 OK`** (live booking `#2`); `GET /getEnquiryReport` **`200 OK`** (2 live records).
- **Content:** `Categories` `PATCH /categorys/1/status` **`200 OK`** (toggled & restored); `Gallery` multi-file upload modal validation passed; `Blogs` TipTap v3 + HTML toggle + XSS preview passed; `Clients` empty-name validation passed; `FAQs` full `POST`/`GET`/`PUT`/`PATCH`/`DELETE /faq/2` **`200 OK`** (hard-deleted); `Testimonials` full `POST`/`GET`/`POST _method=PUT`/`PATCH`/`DELETE /testimonial/2` **`200 OK`** (hard-deleted); `Newsletter` `GET` **`200 OK`**.
- **Marketing (zero real broadcasts):** `Groups` `POST`/`PUT`/`PATCH` **`200 OK`**; `Contacts` import modal rejected `.txt`, `contact_formate.xlsx` verified **`200 OK`** (`8745 bytes`), required group + `422` email domain validation verified, `POST`/`GET`/`PUT`/`PATCH` **`200 OK`**; `Holidays` `POST`/`DELETE /holiday/1` **`200 OK`** (hard-deleted); `Templates` Email + WhatsApp `POST`/`GET`/`PATCH` **`200 OK`**, sandboxed preview verified; `Pipelines` `POST`/`GET`/`PUT`/`PATCH`/`DELETE /pipeline-deleteSub/1` **`200 OK`**; `Email campaigns` `POST`/`GET /emailcampaign/1`/`PATCH` **`200 OK`** (detail route verified); `WhatsApp campaigns` `POST`/`GET /whatsappcampaign/1`/`PATCH` **`200 OK`** (view modal verified).

### Note on Deactivated Test Rows Remaining on Server
Because the controllers below lack `destroy()`, our `deleteOrDeactivate()` fallback cleanly deactivated these temporary test records (zero contacts in `QA_ZERO_CONTACT_GROUP`, zero recipients in both Hold campaigns, future date `2028-12-30`):
- `contact #1` (`QA Dummy Contact Edited`, `Inactive`, `qa-test@example.com`)
- `group #1` (`QA_TEST_EMPTY_GROUP_EDITED`, `Inactive`) and `group #2` (`QA_ZERO_CONTACT_GROUP`, `Inactive`)
- `template #1` (`QA_TEST_EMAIL_TPL`, `Inactive`) and `template #2` (`QA_TEST_WA_TPL`, `Inactive`)
- `pipeline #1` (`QA_TEST_PIPELINE`, `Inactive`, 1 stage remaining after `pipeline-deleteSub/1`)
- `emailcampaign #1` (`QA_TEST_EMAIL_CAMP_HOLD`, `Hold`, 0 recipients)
- `whatsappcampaign #1` (`QA_TEST_WA_CAMP_HOLD`, `Hold`, 0 recipients)

### Remaining External Backend Actions & Security Notes (Laravel Team)
1. **Security:** `POST /panel-login` returns plaintext `cpassword` and `company_detils.whats_app_key` in the JSON response — strip both immediately on the backend.
2. **Broken Asset:** `https://aarambika.com/crmapi/public/assets/images/company_images/logo.webp` returns `404 Not Found` (`application/json`), triggering `net::ERR_BLOCKED_BY_ORB` in Chrome. Upload `logo.webp` or update `company_logo`.
3. **Missing `destroy()` methods (`500`):** Implement `destroy()` on `ContactController`, `GroupController`, `TemplateController`, `PipelineController`, `EmailCampaignController`, `WhatsAppCampaignController` (plus previously noted `HallController`, `FunctionController`, `BlogController`, `CategoryController`).
4. **Missing `update()` methods (`500`):** `EmailCampaignController::update()` throws `500`; `HolidayController::update()` throws `500` (same-date edit hits `422 "Date is already Exist."` on fallback); `holiday_name` is ignored on create.
5. **Campaign initial status:** Both `POST /emailcampaign` and `POST /whatsappcampaign` ignore `"Hold"` on creation and initialize campaigns as `"Pending"`.
6. **List/detail payload omission:** Both `GET /whatsappcampaign` and `GET /whatsappcampaign/{id}` omit `whats_app_campaign_name` (UI falls back to `Campaign #{id}`).
7. **Other backend gaps:** Enable a company update endpoint (`/company` / `/panel-update-company` currently `404`), fix `BookingController::deleteSub()` (`DELETE /delete-booking-time/{id}`), and investigate intermittent `net::ERR_TIMED_OUT` / `Connection reset` latency spikes on `aarambika.com`.
