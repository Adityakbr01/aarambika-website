# CRM Feature Audit

> [!IMPORTANT]
> **Target Project Confirmation:** The prompt references "VV Studio Website admin panel", while the active workspace and open file are `d:\JOB_PROJECTS\aarambika-website` (`src/modules/crm/`). We inspected `D:\JOB_PROJECTS\vv-studio-website` directly and confirmed it contains **only public pages** (`about`, `blog`, `contact`, `faq`, `gallery`, `home`, `services`) with **no admin panel**. `d:\JOB_PROJECTS\aarambika-website` contains the custom CRM UI design and existing CMS modules (`Blogs`, `FAQs`, `Testimonials`), so this audit treats **`d:\JOB_PROJECTS\aarambika-website`** as the target project. Confirm before Phase 4 if a different repository is intended.

- **Source project (read-only reference):** `D:\JOB_PROJECTS\vv-studio-crm` (`package.json` name: `emwa-crm`)
- **Target project:** `d:\JOB_PROJECTS\aarambika-website` (CRM mounted at `/crm` and `/crm/*`)
- **Audit date:** 2027-01-02
- **External API base (target):** `https://aarambika.com/crmapi/public/api` (override via `VITE_API_BASE_URL`)
- **Backend source visibility:** Neither workspace contains the Laravel backend repository or database migrations. Backend routes were audited via read-only unauthenticated HTTP status checks against `https://aarambika.com/crmapi/public/api` (where `401`/`200` confirms a route exists and `404` confirms it is missing). Database schemas, queued jobs, cron schedulers, mail/WhatsApp provider configs, and authenticated response shapes must be confirmed in backend source or Phase 4 sandbox testing.

---

## 1. Architecture & Technology Stack Comparison

| Dimension | Source: `vv-studio-crm` (`emwa-crm`) | Target: `aarambika-website` (`/crm/*`) |
|---|---|---|
| Framework | React `^19.2.8`, Vite `^8.3.0`, JavaScript (`.jsx`/`.js`) | React `^19.3.1`, Vite `^8.4.5`, TypeScript `~7.1.2` (`.tsx`/`.ts`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite` `^4.3.3`), warm ivory/charcoal/gold inline palette (`#F8F6F0`, `#1A1817`, `#C99C4B`), Google Fonts (`Inter`, `Plus Jakarta Sans`) | Tailwind CSS v4 (`@tailwindcss/vite` `^4.3.5`), scoped `@theme` `crm-*` tokens in `src/index.css` (forest `#143f2a` / `#0e2b1e`, cream `#f6f4ef`, gold `#c19a47`, `Cormorant Garamond` + `Manrope`), minimal `src/modules/crm/crm.css` (145 lines) |
| Routing | `react-router-dom` `^7.18.3` with `<Routes>`, `<AuthRoute>`, `<ProtectedRoute>`, nested alias routes | Custom History API router in `src/modules/crm/crmNav.ts` (`pushState`/`replaceState`/`popstate`), lazy-loaded `CrmApp` chunk |
| HTTP Layer | `axios` `^1.20.0` (`src/services/api.js`) with Bearer interceptor and `401` redirect to `/login` | Native `fetch` wrapper (`src/lib/api.ts`) + `crmRequest()` (`src/modules/crm/crmApi.ts`) with envelope error normalization and `401` unauthorized callback |
| Icons | `lucide-react` `^1.46.0` | `lucide-react` `^1.95.0` |
| Notifications | `react-hot-toast` `^2.6.0` | Custom `ToastProvider` / `useToast` portal in `src/modules/crm/crmUi.tsx` |
| Rich Text Editor | `ckeditor4-react` `^4.3.0` (`RichTextEditor.jsx`, `TemplateCKEditor.jsx`) | Simple `<textarea>` + 5 HTML tag-wrap buttons (`h2`, `strong`, `em`, `ul/li`, `p`) in `CrmBlogs.tsx` |
| Crypto / Security | `crypto-js` `^4.2.0` (`src/utils/crypto.js`, `src/components/common/Encryption.jsx`) | None installed |
| State / Context | `AuthContext.jsx`, `AppContext.jsx` | Local React state in `CrmApp.tsx` + `localStorage` helpers (`aarambika_crm_token`, `aarambika_crm_user`) |
| Linting / Checks | ESLint `^10.10.0` | `oxlint` `^1.98.0`, `tsc -b`, `node scripts/check-motion.mjs` |
| Compiler | Standard React plugin | `babel-plugin-react-compiler` `^1.0.0` |
| Server / Storage | External Laravel API only | External Laravel API + Vite/Node middleware `server/requests.ts` (SQLite inbox at `~/.aarambika/requests.sqlite` for `/api/enquiries` and `/api/booking-requests`, distinct from `createWebsiteEnquiry` which posts to `/createEnquiry`) |
| Environment Vars | `VITE_API_BASE_URL`, `VITE_SECRET_KEY` (`.env.example` is empty) | `VITE_API_BASE_URL`, `VITE_PREVIEW_START`, `VITE_PREVIEW_END` (no `.env.example`) |
| Codebase Size | 30 pages, 35 components, 21 service files, 2 contexts, 3 route guards | 14 CRM `.tsx` files + `crmApi.ts`, `crmNav.ts`, `crmUtils.ts`, `crmUi.tsx`, `crm.css` |

> **Source anomaly noted:** `vv-studio-crm`'s `vite.config.js` includes React + Tailwind v4, and `Encryption.jsx` duplicates `encryptId`/`decryptId` already present in `src/utils/crypto.js`. `Header.jsx` renders `null` (removed for cleaner layout). `TemplateCKEditor.jsx` is a thin wrapper over `RichTextEditor.jsx`.

---

## 2. Source Sidebar, Navigation & Complete Route Inventory (`vv-studio-crm`)

From `src/routes/AppRoutes.jsx` and `src/components/layout/Sidebar.jsx`:

### Public Routes (`AuthRoute`)
- `/login` → `LoginPage.jsx`
- `/forgot-password` → `ForgotPasswordPage.jsx`

### Protected Routes (`ProtectedRoute`) — Always Visible to Authenticated Users
| Sidebar Group | Label | Route(s) | Page Component | Gate |
|---|---|---|---|---|
| Top-level | Dashboard | `/`, `/dashboard` | `DashboardPage.jsx` | Auth |
| Website | Category | `/category` | `CategoryPage.jsx` | Auth |
| Website | Blogs Gallery | `/gallery` | `GalleryPage.jsx` | Auth |
| Website | Blogs | `/blog`, `/blog/create`, `/blog/add`, `/blog/edit/:id`, `/blog/view/:id` | `BlogPage`, `BlogFormPage`, `BlogViewPage` | Auth (`isAdmin` deletes) |
| Website | Client | `/client` | `ClientPage.jsx` | Auth |
| Website | FAQ | `/faq`, `/faq/create`, `/faq/add`, `/faq/edit/:id` | `FaqPage`, `FaqFormPage` | Auth (`isAdmin` deletes sub-items) |
| Website | Testimonial | `/testimonial`, `/testimonial/create`, `/testimonial/add`, `/testimonial/edit/:id` | `TestimonialPage`, `TestimonialFormPage` | Auth |
| Website | Enquiries | `/enquiry` | `EnquiryPage.jsx` | Auth (`isAdmin` edits status & deletes) |
| Website | Newsletter | `/newsletter` | `NewsletterPage.jsx` | Auth + `hasEmail` (`isAdmin` deletes) |
| Reports | Downloads | `/downloads`, `/download`, `/reports/downloads` | `DownloadsPage.jsx` | Auth |
| Footer (Avatar) | Profile | `/profile` | `ProfilePage.jsx` | Auth |
| Direct route | Change Password | `/change-password` | `ChangePasswordPage.jsx` | Auth |
| Direct route | Company | `/company` | `CompanyPage.jsx` | Auth |

### Protected Routes — Marketing Section (Admin-Only: `user_type === 2`)
| Sidebar Label | Route(s) | Page Component | Gate |
|---|---|---|---|
| Groups | `/group` | `GroupPage.jsx` | `isAdmin` (Sidebar: `hasEmail \|\| hasWhatsApp`) |
| Contact | `/contact` | `ContactPage.jsx` | `isAdmin` (Sidebar: `hasEmail \|\| hasWhatsApp`) |
| *(Omitted from Sidebar!)* | `/holiday` | `HolidayPage.jsx` | `isAdmin` |
| Template | `/template`, `/template/create`, `/template/add`, `/template/edit/:id` | `TemplatePage`, `TemplateFormPage` | `isAdmin` (Sidebar: `hasEmail \|\| hasWhatsApp`) |
| Pipeline | `/pipeline`, `/pipeline/create`, `/pipeline/add`, `/pipeline/edit/:id` | `PipelinePage`, `PipelineFormPage` | `isAdmin && hasWhatsApp` |
| Email Campaign | `/email-campaign`, `/email-campaign/create`, `/email-campaign/add`, `/email-campaign/view/:id`, plus `/emailcampaign/*` aliases | `EmailCampaignPage`, `EmailCampaignFormPage`, `EmailCampaignViewPage` | `isAdmin && hasEmail` |
| WhatsApp Campaign | `/whatsapp-campaign`, `/whatsappcampaign` | `WhatsAppCampaignPage.jsx` | `isAdmin && hasWhatsApp` |

- **Fallback route:** `*` → `<Navigate to="/category" replace />`

---

## 3. Target Sidebar, Navigation & Route Inventory (`aarambika-website/src/modules/crm`)

From `src/modules/crm/crmNav.ts` and `src/modules/crm/CrmShell.tsx`:

| Sidebar Group | Label | Route | Component | Gate |
|---|---|---|---|---|
| Venue | Overview | `/crm` | `CrmDashboard.tsx` | Token only |
| Venue | Calendar | `/crm/calendar` | `CrmCalendar.tsx` | Token only |
| Venue | Bookings | `/crm/bookings`, `/crm/bookings/:id` | `CrmBookings.tsx`, `CrmBookingDetail.tsx` | Token only |
| Venue | Events & areas | `/crm/events-areas` (aliases: `/crm/halls`, `/crm/functions`) | `CrmCatalog.tsx` | Token only |
| Venue | Enquiries | `/crm/enquiries` | `CrmEnquiries.tsx` | Token only |
| Content | Blogs | `/crm/blogs` | `CrmBlogs.tsx` | Token only |
| Content | FAQs | `/crm/faqs` | `CrmFaqs.tsx` | Token only |
| Content | Testimonials | `/crm/testimonials` | `CrmTestimonials.tsx` | Token only |
| Admin | Reports | `/crm/reports` | `CrmReports.tsx` | Token only |
| Admin | Settings | `/crm/settings` (tabs: Venue details, Profile, Password) | `CrmSettings.tsx` | Token only |
| Unauthenticated | Sign in / Reset | Any `/crm/*` when no token | `CrmLogin.tsx` | Public |

---

## 4. Authentication, Authorization, Roles & Permissions

### Source (`vv-studio-crm/src/context/AuthContext.jsx`)
- **Storage keys:** `emwa_crm_token`, `emwa_crm_user`, `emwa_crm_dotenv`, `emwa_crm_token_expires_at`, `emwa_crm_company`, `emwa_crm_image_url`, `emwa_sidebar_collapsed`.
- **Login:** `POST /panel-login` (`FormData`: `username`, `password`). Parses nested token (`UserInfo.token`, `token`, `access_token`) and `token_expires_at`.
- **Role-based access (`user_type`):**
  - `user_type === 2` → `isAdmin = true`, `canDelete = true` (defaults to `2` when absent).
  - `user_type === 1` → `isUser = true`, `canDelete = false` (hides Marketing section, redirects Marketing routes to `/dashboard`, hides delete buttons in Blog View, FAQ Form, Enquiry, Newsletter; hides Enquiry status dropdown).
- **Channel permissions:** Extracts `isEmail` / `is_email` / `isemail` / `isEmailAccess` and `isWhatsApp` / `is_whatsapp` / `iswhatsapp` / `isWhatsAppAccess` (defaults to `'Yes'` if absent).
  - Controls sidebar visibility (`email`, `whatsapp`, `any`), route access, Dashboard stat cards, Contact fields/columns, Enquiry detail fields, Template type switcher (`Email` vs `WhatsApp`).
- **Dotenv / Encryption config:** Fetches `GET /panel-fetch-dotenv` on startup and post-login, persists hash in `localStorage`.
- **Company sync:** Broadcasts `emwa_company_updated` event; `AppContext` dynamically updates `document.title` and favicon from `company_name` and `company_logo`.
- **Security observation:** `AuthContext.jsx` logs the full login payload, `dotenvHash`, and permission flags to `console.log`/`console.info` — **do not replicate** this noisy/sensitive logging in the target project. Also `crypto.js` contains a hardcoded fallback secret string (`'default_emwa_secret_key_32bytes_len'`) — **do not replicate** hardcoded secrets in the target project.
- **Note on client-side vs server-side RBAC:** All role/channel gates in `vv-studio-crm` are client-side UI/route guards; backend enforcement must be verified in Phase 4.

### Target (`aarambika-website/src/modules/crm/crmApi.ts`)
- **Storage keys:** `aarambika_crm_token`, `aarambika_crm_user`.
- Stores `{ name, username?, email?, role? }` — **does not** extract or persist `user_type`, `isEmail`, `isWhatsApp`, `token_expires_at`, or `panel-fetch-dotenv`.
- Zero role-based route guards, delete-button guards, or channel-flag guards anywhere in `CrmApp.tsx`, `CrmShell.tsx`, or feature components.

---

## 5. Complete API Endpoint Audit & Live Backend Route Check

All routes below come directly from `D:\JOB_PROJECTS\vv-studio-crm\src\services\*.js` plus Aarambika venue extensions in `src/modules/crm/crmApi.ts`. Live status was checked unauthenticated via `GET` against `https://aarambika.com/crmapi/public/api` on 2027-01-02 (`401` = route registered & auth-protected, `200` = public & working, `404` = route absent).

### Core / Auth / Company / CMS Lookup
| Endpoint(s) | Method(s) | Source Service | Target `crmApi.ts` | Live `GET` Check |
|---|---|---|---|---|
| `/panel-check-status` | GET | `api.js` | Used (`checkPanelStatus`) | `200` |
| `/panel-fetch-dotenv` | GET | `api.js` | Not used | `200` |
| `/panel-login` | POST (FormData) | `api.js` | Used (`loginCrm`) | *(POST)* |
| `/panel-send-password` | POST (FormData) | `api.js` | Used (`sendPasswordReset`) | *(POST)* |
| `/panel-change-password` | POST (FormData) | `api.js` | Used (`changePassword`) | *(POST)* |
| `/panel-logout` | POST | `api.js` | Used (`logoutCrm`) | *(POST)* |
| `/panel-fetch-profile` | GET | `api.js` | Used (`fetchProfile`) | *(auth GET)* |
| `/panel-update-profile` | PUT (live API rejects POST w/ `405`) | `api.js` | Used (`updateProfile`, fixed to `PUT`) | *(PUT)* |
| `/getCompany` | GET | *(Aarambika)* | Used (`getCompanySettings`) | `200` |
| `/company` / `/panel-update-company` | GET, POST/PUT | `companyApi.js` | Fallback only; Save disabled | **`404`** |
| `/dashboard` | GET | `dashboardApi.js` | Exported (`getDashboardSummary`), **unused** | `401` |
| `/pageOne`, `/pageOne/{url}` | GET, PUT | `pageOneApi.js` | `getPageOneList()` only | `401` |
| `/pageTwo`, `/pageTwo/{url}` | GET, PUT | `pageTwoApi.js` | `getPageTwoList()` only | `401` |
| `/getSitemap` | GET | *(Aarambika)* | Public API (`src/lib/api.ts`) | `200` |

### Website / CMS Modules
| Module | Endpoint(s) | Method(s) | Live `GET` Check | Target Status |
|---|---|---|---|---|
| Category | `/category`, `/category/{id}`, `/categorys/{id}/status`, `/activeCategorys` | GET, POST, PUT, PATCH, DELETE | `401` (`/category`, `/activeCategorys`) | Partial (`getCategories`, `getActiveCategories`, `createCategory` only) |
| Blogs Gallery | `/gallery`, `/gallery/{id}`, `/gallerys/{id}/status`, `/activeGallerys` | GET, POST, PUT, PATCH, DELETE | `401` (`/gallery`, `/activeGallerys`) | Missing |
| Blogs | `/blog`, `/blog/{id}`, `/blogs/{id}/status` | GET, POST, PUT (`_method=PUT`), PATCH, DELETE | `401` (`/blog`) | Implemented |
| Client | `/client`, `/client/{id}`, `/clients/{id}/status` | GET, POST, PUT (`_method=PUT`), PATCH, DELETE | `401` (`/client`) | Missing |
| FAQ | `/faq`, `/faq/{id}`, `/faqs/{id}/status`, `/faq-sub/{id}` | GET, POST, PUT (JSON), PATCH, DELETE | `401` (`/faq`) | Implemented (+ DnD) |
| Testimonial | `/testimonial`, `/testimonial/{id}`, `/testimonials/{id}/status` | GET, POST, PUT (`_method=PUT`), PATCH, DELETE | `401` (`/testimonial`) | Implemented |
| Enquiries | `/enquiry`, `/enquiry/{id}` | GET, PUT (`enquiryStatus`), DELETE | `401` (`/enquiry`) | Implemented (missing UTM/`enquiryFrom` UI) |
| Enquiry Report | `/getEnquiryReport` (fallback `/enquiry-report`) | GET | `401` (`/getEnquiryReport`) | CSV export only (no preview table) |
| Newsletter | `/newsletter`, `/newsletter/{id}` | GET, DELETE | `401` (`/newsletter`) | Missing |

### Marketing Modules (Admin + Channel-Gated in Source)
| Module | Endpoint(s) | Method(s) | Live `GET` Check | Target Status |
|---|---|---|---|---|
| Groups | `/group`, `/group/{id}`, `/groups/{id}/status`, `/activeGroups` | GET, POST, PUT, PATCH, DELETE | `401` (`/group`, `/activeGroups`) | Missing |
| Contacts | `/contact`, `/contact/{id}`, `/contacts/{id}/status`, `/contactimport` | GET, POST (JSON), PUT (JSON), PATCH, POST (multipart `upload_file`), DELETE | `401` (`/contact`) | Missing |
| Contact Import Template | `/assets/import/contact_formate.xlsx` | GET (static asset) | *(needs Phase 4 check)* | Missing |
| Holidays | `/holiday`, `/holiday/{id}` | GET, POST, PUT (w/ POST+DELETE fallback), DELETE | `401` (`/holiday`) | Missing |
| Templates | `/template`, `/template/{id}`, `/templates/{id}/status`, `/activeTemplates/{type}` | GET, POST, PUT (`_method=PUT`), PATCH, DELETE | `401` (`/template`, `/activeTemplates/Email`, `/activeTemplates/WhatsApp`) | Missing |
| Pipelines (WhatsApp) | `/pipeline`, `/pipeline/{id}`, `/pipelines/{id}/status`, `/pipeline-deleteSub/{id}`, `/activePipelines` | GET, POST (JSON), PUT (JSON), PATCH, DELETE | `401` (`/pipeline`, `/activePipelines`) | Missing |
| Email Campaigns | `/emailcampaign`, `/emailcampaign/{id}`, `/emailcampaigns/{id}/status`, `/emailcampaign-deleteSub/{id}` | GET, POST, PUT (`_method=PUT`), PATCH (`Pending`/`Sent`/`Hold`), DELETE | `401` (`/emailcampaign`) | Missing |
| WhatsApp Campaigns | `/whatsappcampaign`, `/whatsappcampaign/{id}`, `/whatsappcampaigns/{id}/status`, `/whatsappcampaign-deleteSub/{id}` | GET, POST, PUT, PATCH (`Pending`/`Sent`/`Hold`), DELETE | `401` (`/whatsappcampaign`) | Missing |

### Target-Only Venue Operations Modules (Must Be Preserved)
| Module | Endpoint(s) | Live `GET` Check | Known Backend Notes |
|---|---|---|---|
| Halls | `/hall`, `/hall/{id}`, `/halls/{id}/status`, `/activeHalls`, `/delete-hall-images/{id}` | `401` (`/hall`), `200` (`/activeHalls`) | No `destroy()` method on backend |
| Functions | `/functions`, `/functions/{id}`, `/functionss/{id}/status`, `/activeFunctiions`, `/delete-functions-images/{id}` | `401` (`/functions`), `200` (`/activeFunctiions`) | Exact spelling `activeFunctiions` / `functionss` |
| Bookings | `/booking`, `/booking/{id}`, `/bookings/{id}/status`, `/delete-booking-time/{id}` | `401` (`/booking`) | `booking_hall_ids` & `booking_function_id` must be strings; `booking_no_of_people` required; no booking delete by design; `DELETE /delete-booking-time/{id}` previously threw `500 BookingController::deleteSub()` undefined |
| Booking Report | `POST /getBookingReport` | *(POST)* | Previously threw `500 SQLSTATE[42S22]` (`booking_payment.booking_from_date`); frontend falls back to live bookings |

> **Key discovery:** The Aarambika Laravel API already registers **all** VV Studio CRM resource routes (`category`, `gallery`, `blog`, `client`, `faq`, `testimonial`, `enquiry`, `getEnquiryReport`, `newsletter`, `group`, `contact`, `holiday`, `template`, `pipeline`, `emailcampaign`, `whatsappcampaign`, `pageOne`, `pageTwo`, `dashboard`, `panel-fetch-dotenv`). The only missing route confirmed by probe is `GET /company` (`404`, replaced by `GET /getCompany`).

---

## 6. Module-by-Module Functional Details (Source Code Verified)

### Reusable Components Inventory (`vv-studio-crm/src/components/common/`)
- `DeleteConfirmModal.jsx` (target equivalent: `ConfirmDialog` in `crmUi.tsx`)
- `Pagination.jsx` (target equivalent: `Pagination` in `crmUi.tsx`)
- `RichTextEditor.jsx` (CKEditor 4: Source, Preview, Cut/Copy/Paste, Undo/Redo, Find/Replace, Bold/Italic/Underline/Strike/Sub/Sup, Lists, Outdent/Indent, Blockquote, Align, Link/Unlink/Anchor, Image, Table, HR, SpecialChar, Styles/Format/Font/FontSize, TextColor/BGColor, Maximize, ShowBlocks) — **no equivalent in target**
- `SearchableSelect.jsx` — **no equivalent in target**
- `StatsSummaryBar.jsx` — **no equivalent shared component in target** (dashboard uses bespoke KPI tiles)
- `StatusFilterToggle.jsx` — **no equivalent shared component in target** (tabs rendered inline)
- `LogoutConfirmModal.jsx` — **no equivalent in target** (logout fires immediately)
- `Encryption.jsx` (duplicate of `src/utils/crypto.js`)

### Data Models & Payloads Discovered (Inferred from Frontend Services)
- **Category:** `id`, `category_name`, `category_status` (`Active`/`Inactive`)
- **Gallery:** `id`, `gallery_image`, `gallery_status` (`Active`/`Inactive`) — supports batch multi-file upload loop in `GalleryPage.jsx`
- **Blog:** `id`, `blog_title`, `blog_slug`, `blog_short_description`, `blog_description` (HTML), `blog_categories_ids`, `blog_banner_image`, `blog_banner_image_alt`, `blog_meta_keywords`, `blog_status`, `blog_index` (`1`/`0`), `blog_front` (`1`/`0`), `blog_featured` (`1`/`0`), `created_at` / `blog_created_date`
- **Client:** `id`, `clients_name`, `clients_image`, `clients_status` (`Active`/`Inactive`)
- **FAQ:** Parent `{ id, faq_for, faq_status, subs[] }`; Sub `{ id?, faq_sort, faq_for, faq_heading, faq_que, faq_ans, faq_status (1/0) }`
- **Testimonial:** `id`, `testimonial_for`, `testimonial_client_name`, `testimonial_description`, `testimonial_rating` (1–5), `testimonial_status`, `testimonial_updated_date`, `updated_at`
- **Enquiry:** `id`, `enquiryFullName`, `enquiryMobile`, `enquiryEmail`, `enquiryService`, `enquiryFrom`, `enquiryMessage`, `enquiryStatus` (`Pending`/`Processing`/`Completed`/`Cancel`), `utm_source`, `utm_medium`, `utm_campaign`
- **Newsletter:** `id`, `email` (`newsletter_email`)
- **Group:** `id`, `group_name`, `group_status` (`Active`/`Inactive`)
- **Contact:** `id`, `contact_name`, `contact_email`, `contact_mobile`, `contact_address`, `group_ids: number[]`, `contact_status` (`Active`/`Inactive`); Bulk import: `FormData(upload_file)` accepting `.xlsx`, `.xls`, `.csv` up to 20 MB
- **Holiday:** `id`, `holiday_date` (YYYY-MM-DD), `holiday_name` (optional label); used by campaigns as blackout dates
- **Template:** `id`, `template_name`, `template_type` (`Email`/`WhatsApp`), `template_id` (equals `template_name` for Email; external provider ID for WhatsApp), `template_url` (webview URL for Email, empty for WhatsApp), `template_design` (HTML for Email, empty for WhatsApp), `template_status` (`Active`/`Inactive`)
- **Pipeline:** Parent `{ id, pipeline_name, pipeline_status, subs[] }`; Sub `{ id?, pipeline_sub_name, pipeline_sub_template_id, pipeline_sub_time (integer delay, 0 = immediate), pipeline_sub_status }`
- **Email Campaign:** `id`, `email_campaign_name`, `email_campaign_template_id`, `email_campaign_subject`, `email_campaign_date`, `email_campaign_group` (comma-separated group IDs), `email_campaign_holiday` (`Yes`/`No`), `email_campaign_status` (`Pending`/`Sent`/`Hold`), `subs[]` (recipient execution entries removable via `DELETE /emailcampaign-deleteSub/{id}`)
- **WhatsApp Campaign:** `id`, `whats_app_campaign_name`, `whats_app_campaign_pipeline_id`, `whats_app_campaign_date`, `whats_app_campaign_group` (comma-separated IDs on create, array on JSON PUT / `[]` on FormData fallback), `whats_app_campaign_holiday` (`Yes`/`No`), `whats_app_campaign_status` (`Pending`/`Sent`/`Hold`), `subs[]` (`DELETE /whatsappcampaign-deleteSub/{id}` exists in service; view modal shows groups/pipeline/holiday/status)

### Third-Party Integrations & Background Jobs
- **In frontend source (`vv-studio-crm`):**
  - **CKEditor 4 (`ckeditor4-react`):** Note — CKEditor 4 reached EOL and `versionCheck: false` is set in `RichTextEditor.jsx`. Evaluate a modern maintained editor (e.g., TipTap or sanitized contentEditable/Quill/TinyMCE) vs compatibility in Phase 3.
  - **Google Fonts:** `Inter` + `Plus Jakarta Sans` (target uses self-hosted fonts in `public/fonts/` — keep target's typography!).
  - **Email & WhatsApp delivery / Holiday blackout execution / Pipeline drip scheduling:** **No** email SDK, WhatsApp API client, webhook handler, queue worker, or cron scheduler exists in either React frontend. All campaign execution, holiday-skipping, template rendering, and recipient `subs[]` generation run entirely inside the external Laravel backend.
- **Validation, Filtering, Search & Pagination patterns (Source):**
  - `useDebounce` (`350ms`) across list pages
  - Server-side `page`, `search`/`q`, `status` query params (Laravel paginator envelope: `current_page`, `last_page`, `per_page`, `total`, `from`, `to`)
  - Soft-deactivate fallback (`PATCH .../{id}/status` → `Inactive` or `Hold`) when backend controllers lack `destroy()` and return `500` / `"undefined method"`.
