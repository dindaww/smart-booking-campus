# Smart Campus Room Booking — Frontend Handover

**Audience:** incoming frontend, Security, and AI integration developers  
**Scope:** current `frontend/` source after the Vite-to-Next.js migration  
**Evidence note:** this document describes checked-in source and prior audit evidence. A route or service existing in source does not establish that its live API flow works. Items marked **Needs Verification** were not exercised against a running Laravel service in this environment. No credentials or secret values are included.

## 1. Executive summary

The frontend is a Next.js App Router application (Next 16 / React 19) that retains most feature UI under `src/legacy-pages/`. App Router files adapt those screens to file-based URLs. Shared interactive navigation and session state are mounted in a client shell. Laravel is the system of record for accounts, roles, rooms, bookings, facilities, notifications, and administration; Axios uses the Laravel Sanctum cookie session from the browser. Public landing/about content is statically rendered; public room pages use server-side Laravel reads for SEO; private and admin features load after client session restoration.

The frontend is not a security boundary. Laravel middleware and policies must authorize all protected reads and writes. The most consequential known integration gaps are the frontend's admin room list expecting `GET /api/v1/admin/rooms` (not found in the inspected backend route list) and booking UI fields `activity` / `requirement_file` exceeding the inspected backend booking validation/persistence contract. The AI recommendation request is implemented, but live behavior and security controls still need testing.

## 2. Architecture

```mermaid
flowchart TD
  Browser[Browser / Next.js App Router] --> Routes[src/app route entries]
  Routes --> Shell[src/app/shell.jsx client shell]
  Shell --> Auth[AuthProvider + AuthContext]
  Shell --> Shared[Navbar / AuthModal / Footer]
  Routes --> Screens[src/legacy-pages feature screens]
  Screens --> Services[src/services Axios services]
  Services -->|HTTPS + Sanctum cookies + XSRF| Laravel[Laravel API]
  Routes -->|server fetch for public room content| Laravel
  Laravel --> DB[(Laravel data store)]
```

### Project structure and important files

| Path | Responsibility and dependencies | Rendering / notes |
|---|---|---|
| `frontend/src/app/` | App Router route entries, root layout, public SEO and server data helpers, sitemap/robots handlers. Route files import feature screens from `legacy-pages`. | Route wrappers without a directive are Server Components by default; imported interactive screens declare `use client`. |
| `frontend/src/app/layout.jsx` | Imports global styles; loads local Inter using `next/font/local`; defines metadata base/default title template, Open Graph/Twitter defaults, favicon, and site-wide EducationalOrganization/WebSite JSON-LD; mounts `ClientShell` and the server-rendered Footer slot. | Server Component. |
| `frontend/src/app/shell.jsx` | Wraps the app in `AuthProvider`; controls shared navbar/footer visibility, auth modal, session-check shell, route redirects, login return target, and client-side admin/user role UX. Uses Next `usePathname`/`useRouter`. | Client Component; avoid moving session-dependent rendering into static server output. |
| `frontend/src/app/room-data.js` | Server-only fetch helpers for Laravel public room list/detail. Supports filter parameters, pagination for all-room sitemap/static-param reads, no-store fresh list reads, and tagged 60/300-second cached reads. | Used by `/rooms`, room details, sitemap. Do not import into browser components. |
| `frontend/src/app/rooms/[roomId]/page.jsx` | `generateStaticParams`, ISR setting, dynamic room metadata, Place and BreadcrumbList JSON-LD, missing-room handling, and handoff to interactive `RoomDetail`. | Server route wrapper; dynamic params enabled, 300-second revalidation. |
| `frontend/src/app/sitemap.js`, `robots.js` | Generate sitemap from static public routes plus Laravel room records; crawler rules exclude private/auth/admin URLs. | Metadata routes; sitemap revalidates every 60 seconds. |
| `frontend/src/legacy-pages/` | Retained React screens: landing/about, room list/detail, dashboard, booking flow/history/detail, profile, AI recommendation, admin users/analytics/pages. `legacy` is a folder name only; it is not a second router. | Stateful screens are client-rendered/hydrated. Keep it outside `src/pages/` to avoid Next's Pages Router. |
| `frontend/src/legacy-pages/adminpages/` | Admin dashboard, booking, room editor/list, facilities, and related administration UI (`AdminPages.jsx`); analytics and user screen split into separate files. | Client screens; rely on `AdminLayout` and backend authorization. |
| `frontend/src/components/` | Shared `Navbar`, `Footer`, `AuthModal`, `RoomImage`, `CategoryImage`, `ProfilePhotoPicker`, `ArrowIcon`. | Interactive components are client components. Footer and ArrowIcon are server-compatible where imported. |
| `frontend/src/layouts/AdminLayout.jsx` | Admin sidebar/header, logout, client role check and access-denied UX. | Client Component. Backend must independently enforce admin permissions. |
| `frontend/src/contexts/`, `frontend/src/hooks/` | `authContext.js` defines context; `AuthProvider.jsx` restores `/auth/me` and exposes login/register/reset/logout/update methods; `useAuth.js` is the context hook. | Provider is client-only. |
| `frontend/src/services/` | Axios instance and domain clients for auth, rooms, bookings, profile/notifications, admin, AI. UI should call these rather than duplicate endpoint details. | Browser requests, except public room server reads in `app/room-data.js`. |
| `frontend/src/utils/` | `roles.js` role normalization; `campusTime.js` Asia/Makassar date key; `bookingPolicy.js` temporary default booking hours; `previewData.js` sample presentation data/date formatter. | Pure helpers, except preview data is a fixture and not the live source of truth. |
| `frontend/src/lib/routerCompat.jsx` | Compatibility helpers (`Link`, `NavLink`, `useNavigate`) backed by Next navigation. New work should prefer `next/link` and `next/navigation` directly unless preserving an existing screen. | Client compatibility adapter. |
| `frontend/src/index.css`, `App.css`, `styles/enhancements.css` | Global reset/base, application component and layout styling, incremental calendar/admin/booking UI additions. Imported in that order by root layout. | Global CSS; preserve shared class conventions and responsive breakpoints. |
| `frontend/public/` | Static Undiksha logo, campus/AI illustrations, favicon and SVG icon asset. | Referenced by root metadata and UI. |
| `frontend/package.json` | Scripts: `dev` (`next dev -p 5174`), `build` (`next build --webpack`), `start` (`next start -p 5174`), `lint` (`eslint .`). Dependencies include Next, React, Axios, Tailwind CSS v4 and Inter font package. | No explicit Node engine is declared; use a Node version supported by installed Next 16. **Exact required version Needs Verification.** |
| `frontend/next.config.mjs` | Configures `next/image` remote image hosts (Unsplash and API origin), Turbopack root, and one experimental build CPU for the current Windows/OneDrive environment. | Remote API host is derived from API URL env. |
| `frontend/eslint.config.js` | ESLint JS and React Hooks flat config, ignores generated output/dependencies. | Run with `npm run lint`. |
| `frontend/.env.example` | Local, non-secret origin placeholders. `.env.local` is ignored and must not be committed. | Actual deployment values must be supplied by the deployment environment. |
| `frontend/POST_MIGRATION_AUDIT.md` | Prior migration/SEO audit, including checked static artifacts, route build classification, API gaps, and testing limitations. | Useful supplemental evidence, not a replacement for live tests. |

### Route inventory

| URL | App Router file | Screen/behavior | SEO/access |
|---|---|---|---|
| `/` | `src/app/page.jsx` | `LandingPage`; room category lookup, search form, hero and public content. | SSG, canonical and route metadata. |
| `/about` | `src/app/about/page.jsx` | `AboutPage`, public campus/about content. | SSG, canonical and route metadata. |
| `/rooms` | `src/app/rooms/page.jsx` | Server fetches initial room page using URL filters; client `RoomList` handles interactive filters/pagination. | `force-dynamic`, public metadata. |
| `/rooms/[roomId]` | `src/app/rooms/[roomId]/page.jsx` | Server room data/metadata/schema; client `RoomDetail` loads availability and handles interaction. | ISR 300 seconds; `dynamicParams=true`; missing API 404 calls `notFound`; API unavailable produces fallback. |
| `/login`, `/register`, `/reset-password` | corresponding `src/app/*/page.jsx` | Static headings; shared `AuthModal` is opened by shell for those paths. | `noindex,nofollow`. |
| `/dashboard` | `src/app/dashboard/page.jsx` | User booking summary, calendar/schedules, room quick links. | Session guarded; `noindex,nofollow`. |
| `/booking/new/[roomId]` | `src/app/booking/new/[roomId]/page.jsx` | `BookingFlow` room booking form. | Session guarded; `noindex,nofollow`. |
| `/booking/confirmation` | `src/app/booking/confirmation/page.jsx` | Same `BookingFlow` in confirmation mode, booking ID from query. | Session guarded; `noindex,nofollow`. |
| `/bookings` | `src/app/bookings/page.jsx` | Paginated booking history. | Session guarded; `noindex,nofollow`. |
| `/bookings/[bookingId]` | `src/app/bookings/[bookingId]/page.jsx` | Booking detail and cancel action. | Session guarded; `noindex,nofollow`. |
| `/profile` | `src/app/profile/page.jsx` | Profile edit, password change and profile photo. | Session guarded; `noindex,nofollow`. |
| `/ai-recommendation` | `src/app/ai-recommendation/page.jsx` | Recommendation request form and results. | Session guarded; `noindex,nofollow`. |
| `/admin` | `src/app/admin/page.jsx` | Admin summary/dashboard. | Admin shell/role UX; `noindex` not explicitly exported on the admin route itself (crawler exclusion in robots applies). Verify direct metadata policy before deployment. |
| `/admin/rooms`, `/admin/rooms/new`, `/admin/rooms/[roomId]/edit` | corresponding App Router files | Room inventory/editor/photo upload. | Admin layout and backend authorization required. |
| `/admin/facilities`, `/admin/bookings`, `/admin/users`, `/admin/analytics` | corresponding App Router files | Facility, booking, user, and analytics administration. | Admin layout and backend authorization required. |
| `/sitemap.xml`, `/robots.txt` | `src/app/sitemap.js`, `robots.js` | Dynamic metadata routes. | Room entries depend on public Laravel API data and configured production origin. |

The admin route group has `src/app/admin/layout.jsx`; inspect it before adding route-level access behavior. Route guarding in the shell and admin layout is for user experience only, never authorization.

## 3. Page features and current status

| Feature | Route / screen and main dependencies | Current implementation and limitations |
|---|---|---|
| Landing / public navigation | `/`, `LandingPage.jsx`, `Navbar`, `Footer`, `roomService` | Public SSG shell; category lookup and search navigate to filtered room listing. API-dependent category/search behavior Needs Verification. |
| About | `/about`, `AboutPage.jsx` | Public server-renderable page with Next Image. Static HTML and metadata were inspected in prior audit. |
| Room search/list/filter | `/rooms`, `RoomList.jsx`, `roomService`, server `getRoomsServer` | Filters include keyword, building, category, capacity, facilities, dates/times/availability; client pagination. SSR initial records only when API reachable. Live behavior Needs Verification. |
| Room detail/facilities | `/rooms/[roomId]`, `RoomDetail.jsx`, `RoomImage`, `roomService` | Detail, facility display and booking navigation; detail metadata/schema produced on server. Dynamic values and image matching Need Verification against real API record. |
| Availability/calendar | Room detail and dashboard, `getRoomAvailability`; dashboard calendar state | Requests room availability and shows schedule/occupied periods. Time helpers use `Asia/Makassar`; default booking policy is hard-coded temporary 07:00–21:00. API semantics and daylight/time conversion need live testing. |
| Registration/login/reset/logout | Auth paths + `AuthModal`, `AuthProvider`, `authService` | Laravel Sanctum cookie flow, CSRF-cookie fetch, login/register/logout, forgot/reset password. Registration attempts to close the session created by backend and returns to login UX. Live cookie/CORS/session flow Needs Verification. Social-provider iconography/props exist but OAuth integrations are not evidenced as wired. |
| User dashboard | `/dashboard`, `Dashboard.jsx`, room and booking services | Booking counts/list, room list and month calendar/schedules. Data and error/loading states present. Live test Needs Verification. |
| Booking request/confirmation | `/booking/new/[roomId]`, `/booking/confirmation`, `BookingFlow.jsx`, booking/room services | Validates time range and submits multipart form, displays confirmation by reloading booking. Audit found `activity` / `requirement_file` are sent by frontend but not accepted/persisted in inspected backend contract; do not promise those values were saved. |
| Booking history/detail/cancel | `/bookings`, `/bookings/[bookingId]`, `BookingHistory.jsx`, `BookingDetail.jsx` | Paginated/filterable history, detail, room lookup and cancel request. API response shape and authorization Needs Verification. |
| User profile | `/profile`, `Profile.jsx`, `ProfilePhotoPicker`, `profileService` | Loads and updates name, changes password, uploads/deletes photo, syncs profile into auth context. Live uploads/session behavior Needs Verification. |
| Notifications/profile dropdown | `Navbar.jsx`, `notificationService`, `AuthProvider` | Authenticated navigation, notification count/list, mark-read actions and booking-detail navigation. Requires live session/API verification. |
| AI recommendations | `/ai-recommendation`, `AIRecommendation.jsx`, `aiService`, `getFacilities` | Form collects attendee count, facilities, date/start/end, optional activity type; results are rendered from `response.data`. Detailed contract below. No live AI success claim. |
| Admin dashboard/analytics | `/admin`, `/admin/analytics`, `AdminPages.jsx`, `AdminAnalytics.jsx`, `adminService` | Summary, booking counts, room analytics and filters. API and role path Needs Verification. |
| Admin booking management | `/admin/bookings`, `BookingManagement` in `AdminPages.jsx` | Filters and pagination, status decisions, booking detail/document viewing in screen code. Backend response/download behavior Needs Verification. |
| Admin room management | `/admin/rooms`, `/admin/rooms/new`, `/admin/rooms/[roomId]/edit`, `RoomManagement`/`RoomEditor` | Create/edit/delete and photo upload UI; uses facilities/categories. **Known contract failure:** admin list calls GET endpoint absent in inspected route list. Do not assume inventory list works. |
| Facilities | `/admin/facilities`, `FacilityManagement` | Create/update/delete and public facility lookup. Live API test Needed. |
| User management | `/admin/users`, `AdminUsers.jsx` | Search/filter and status updates. Role editing is not clearly supported by the service; check backend permissions and UI before promising. |

## 4. Authentication, session, and navigation

```mermaid
sequenceDiagram
  participant U as User
  participant S as ClientShell/AuthProvider
  participant A as authService/Axios
  participant L as Laravel Sanctum API
  U->>S: Open app/private URL
  S->>A: getCurrentUser()
  A->>L: GET /api/v1/auth/me (with credentials)
  L-->>S: User or unauthenticated
  alt login/register/reset
    U->>S: Submit AuthModal form
    S->>A: Fetch /sanctum/csrf-cookie, then auth POST
    A->>L: Cookie-authenticated request + XSRF token
    L-->>S: User/result
    S->>S: Set user in context; route by role / requested path
  else logout
    U->>S: Log out
    S->>A: Fetch CSRF cookie then POST /api/v1/auth/logout
    A->>L: End server session
    L-->>S: Success; clear context and return to /
  end
```

- `AuthProvider` begins with `{user:null,isLoading:true}` and calls `GET /api/v1/auth/me` after hydration. There is no token stored by this provider; Axios sends cookies with `withCredentials: true` and `withXSRFToken: true`.
- Login/register/forgot/reset/logout request `/sanctum/csrf-cookie` first. Browser requests use `NEXT_PUBLIC_API_BASE_URL`; same-site/cross-origin cookie attributes, CORS allowed origins, Sanctum stateful domains and HTTPS must agree with deployment.
- `isAdminUser` accepts a `roles` array containing strings or objects with `name`, or `user.role === 'admin'`.
- `ClientShell` detects private route prefixes and opens auth modal for anonymous users. On success it routes admins to `/admin`; other users return to originally requested private path, pending path, or `/dashboard`. An authenticated user visiting login/register routes is redirected based on role. Admin users outside admin routes are directed to `/admin`.
- Admin layout provides a second frontend role check. A regular user sees access-denied UX. A user can still alter client state or call endpoints directly: server middleware/policies must validate every request.
- When API is unavailable, `getCurrentUser` treats the result as no user. This makes outage resemble logged-out UX; no offline persistent Laravel session store is implemented.
- A development demo auth helper exists (`demoAuthService.js`) and stores a PBKDF2-derived demo credential/session in localStorage, but it is not wired into `AuthProvider` in the inspected flow. It also contains `import.meta.env.DEV`, a Vite-era expression that should be reviewed before any future use in Next. Do not use it for production auth.

## 5. API integration reference

Base URL: browser Axios uses `NEXT_PUBLIC_API_BASE_URL`; server room reads use `API_BASE_URL` then public fallback. Methods and payload fields below are from source. Response envelope is included only where code reads a specific field; otherwise exact response is **Needs Verification**. API request/response validation should be done against current Laravel routes, request validators and resources before changing UI assumptions.

| Feature | Frontend service / endpoint | Request data | Response consumed by frontend | Status |
|---|---|---|---|---|
| CSRF | `authService`; `GET /sanctum/csrf-cookie` | none | XSRF cookie side effect | Implemented; live cookie verification needed. |
| Login | `POST /api/v1/auth/login` | `{email,password}` | Extracts user from `data.user`, `user`, or `data`; message from `meta.message` or `message` | Implemented; Needs Verification. |
| Register | `POST /api/v1/auth/register` | `{name,email,password,password_confirmation}` | User/message extracted as above; then attempts `POST /logout` | Implemented; session cleanup semantics need testing. |
| Current session | `GET /api/v1/auth/me` | cookie session | User from flexible envelope | Implemented; Needs Verification. |
| Logout | `POST /api/v1/auth/logout` | none; CSRF first | success/failure | Implemented; Needs Verification. |
| Forgot password | `POST /api/v1/auth/forgot-password` | `{email}` | message | Implemented; email delivery/backend behavior Needs Verification. |
| Reset password | `POST /api/v1/auth/reset-password` | `{token,email,password,password_confirmation}` | message | Implemented; token flow Needs Verification. |
| Room list | `GET /api/v1/rooms` | optional query params; UI uses `q`, `building`, `category`, `capacity`, facilities and availability dates; pagination/sort fields also used | Usually `response.data`, server helper reads `{data,meta}` | Implemented; live query shape Needs Verification. |
| Room detail | `GET /api/v1/rooms/{roomId}` | path ID | `data`/`room`/direct record on server; client service returns full envelope | Implemented; API record shape must match SEO fields. |
| Room availability | `GET /api/v1/rooms/{roomId}/availability` | query `start_at`, `end_at` | Full envelope; exact slot fields Needs Verification | Implemented; live calendar Needs Verification. |
| Categories | `GET /api/v1/room-categories` | none | list in `data` in consumers | Implemented; Needs Verification. |
| Facilities | `GET /api/v1/facilities` | none; 10-second timeout | list in `data` | Implemented; Needs Verification. |
| AI room recommendations | `POST /api/v1/ai/room-recommendations` | `{attendees:number, facilities:string[], start_at:ISO, end_at:ISO, activity_type?:string}` | UI reads `response.data` as room array; precise fields Needs Verification | Implemented UI/service; backend/live security and response need test. |
| Create booking | `POST /api/v1/bookings` | multipart FormData from every nonempty payload property; screen sends room/time/attendees/purpose and additional activity/document fields | `response.data.data` interpreted as saved booking; exact schema Needs Verification | Partial/contract mismatch: activity/document unsupported in inspected backend request/schema. |
| Booking history | `GET /api/v1/bookings` | query status/page/per_page and other filters | full envelope; screen reads `data` and pagination metadata | Implemented; Needs Verification. |
| Booking detail | `GET /api/v1/bookings/{bookingId}` | path ID | `data.data` | Implemented; Needs Verification. |
| Cancel booking | `POST /api/v1/bookings/{bookingId}/cancel` | `{cancellation_reason?:string}` | `data.data` | Implemented; backend transition authorization Needs Verification. |
| Profile | `GET /api/v1/profile` | session cookie | `data.data` profile | Implemented; Needs Verification. |
| Update profile | `PATCH /api/v1/profile` | `{name}` currently used | `data.data`, optional `meta.message` | Implemented; Needs Verification. |
| Change password | `PUT /api/v1/profile/password` | payload fields from Profile screen (current/new/confirmation; verify source before changing contract) | message | Implemented; live validation Needs Verification. |
| Upload/delete photo | `POST /api/v1/profile/photo` multipart `photo`; `DELETE /api/v1/profile/photo` | image file / none | upload reads `data.photo_url` | Implemented; size/content validation and storage URL need verification. |
| Notifications | `GET /api/v1/notifications?per_page=10`; `PATCH /api/v1/notifications/{id}/read`; `POST /api/v1/notifications/read-all` | notification ID / none | list from `data`, count from `meta.unread_count` | Implemented in Navbar service; live authorization/shape Needs Verification. |
| Admin summary | `GET /api/v1/admin/analytics/summary` | optional query params | `data.data` | Implemented; live route/role test Needed. |
| Admin room analytics | `GET /api/v1/admin/analytics/rooms` | optional query/date/category params | full envelope | Implemented; live test Needed. |
| Admin users | `GET /api/v1/admin/users` | q/status/role/page/per_page in UI | full envelope | Implemented; live test Needed. |
| Admin user status | `PATCH /api/v1/admin/users/{userId}/status` | `{status}` | `data.data` | Implemented; authorization/allowed statuses Need Verification. |
| Admin bookings | `GET /api/v1/admin/bookings` | status/q/room_id/from/to/page/per_page | full envelope | Implemented; live test Needed. |
| Admin booking decision | `PATCH /api/v1/admin/bookings/{bookingId}/status` | UI payload includes status and decision/rejection details; exact backend validation Needs Verification | `data.data` | Implemented; live test Needed. |
| Admin room listing | `GET /api/v1/admin/rooms` | q/status/page/per_page | full envelope | **Known failure:** inspected Laravel route list did not expose GET for this path; only POST was present. Requires backend contract confirmation. |
| Admin room create/update/delete | `POST /api/v1/admin/rooms`; `PUT /api/v1/admin/rooms/{roomId}`; `DELETE /api/v1/admin/rooms/{roomId}` | room form payload; exact request fields in `RoomEditor` | `data.data` on create/update | Source integrated; live tests and request validator confirmation Needed. |
| Admin room photo | `POST /api/v1/admin/rooms/{roomId}/photo` multipart `photo` | image file | `data.data` | Implemented; live upload/authorization Needs Verification. |
| Admin facilities | `POST /api/v1/admin/facilities` `{name}`; `PUT /api/v1/admin/facilities/{id}` `{name}`; `DELETE /api/v1/admin/facilities/{id}` | name or ID | `data.data` for writes | Implemented; live test Needed. |

### Frontend-to-backend request flow

```mermaid
sequenceDiagram
  participant UI as React screen
  participant V as Domain service (src/services)
  participant X as Axios (services/api.js)
  participant L as Laravel API
  UI->>V: invoke feature method
  V->>X: relative API path + payload
  X->>L: NEXT_PUBLIC_API_BASE_URL + cookies/XSRF
  L-->>X: JSON envelope / HTTP error
  X-->>V: response or Axios error
  V-->>UI: data or mapped success/error
```

`src/app/room-data.js` is the separate server-side path. It uses native `fetch` and `API_BASE_URL`, returns `null`/fallback on non-OK/network errors, and does not forward browser session cookies. Use it only for public room data.

## 6. AI recommendation handover

`src/app/ai-recommendation/page.jsx` mounts `src/legacy-pages/AIRecommendation.jsx`; it calls `getFacilities()` for options and `getRoomRecommendations()` for submission. The recommendation screen is behind the shell's private-route UX and is marked `noindex,nofollow`.

**Form behavior:** required attendees, date, start and end; optional free-text activity type (max 100 chars); selectable facilities whose names come from Laravel. It rejects invalid/non-future ranges using an `+08:00` campus offset. It converts times to ISO strings before submission. Facilities are de-duplicated at the selection-state level. It does not collect a free-form requirements narrative or a description field. Those are not part of this current recommendation payload.

**Request:** `POST /api/v1/ai/room-recommendations` with `attendees`, `facilities`, `start_at`, `end_at`, optional `activity_type`; Axios timeout is 20 seconds. On success the component assumes `response.data` is a room list and stores the submitted criteria for display. It scrolls results into view. Loading, facility-load error, request error, and empty/result UI are handled client-side. Recommendation ranking/availability is described in UI copy as capacity/facility fit and free-at-selected-time; actual ranking and filtering are backend responsibilities and are unverified here.

**Security + AI developer follow-up:** verify Laravel auth/middleware and rate limits, validate and bound every field server-side, ensure availability and eligibility are authoritative at booking time, avoid logging sensitive activity/requirements, handle prompt injection if free text is later added, define response schema/version, test malformed/empty/error responses, and document model/provider/data-retention behavior. Do not put provider keys or model credentials in `NEXT_PUBLIC_*` variables or browser bundles. Any richer requirements/description support requires a confirmed backend request contract before the form changes.

## 7. Next.js migration, SEO and performance

### Rendering model

| Route | Source declaration / observed evidence | Interpretation and remaining validation |
|---|---|---|
| `/`, `/about` | Static route entries; build manifest in prior audit classified both static; generated HTML inspected for visible page content before hydration. | SSG. Confirm again after content changes. |
| `/rooms` | `dynamic = 'force-dynamic'`; server reads use `{cache:'no-store'}`; prior build manifest marks dynamic. | Per-request SSR for initial records. API was unavailable, so actual populated HTML Needs Verification. |
| `/rooms/[roomId]` | `revalidate=300`, `generateStaticParams()` from room API, `dynamicParams=true`; build classified as generated-param route. | ISR/revalidation is configured; actual cache refresh/new/deleted ID runtime behavior Needs Verification. With backend outage, fallback metadata/page can render, so generated static parameter coverage may be empty. |
| Private/auth/admin routes | Route wrappers default server but import client feature screens; shell restores session in browser; private screen initial HTML is shell/placeholder. | Client data after hydration; no private user record should be emitted by static build. Live session output Needs Verification. |
| `/sitemap.xml` | Metadata route with `revalidate=60`; fetches all API pages using helper. | ISR-like revalidation; live room URL completeness depends on API pagination and uptime. |

### SEO implementation

- Root metadata in `src/app/layout.jsx`: `metadataBase` from `NEXT_PUBLIC_SITE_URL`; title default/template, description, favicon, OG site defaults, Twitter card defaults.
- `/` and `/about` define unique descriptions, canonical paths, OG and Twitter titles/descriptions. `/rooms` has corresponding listing metadata. Room metadata uses name/building/category/capacity/facilities/description/image and unique ID fallback. Room API errors receive fallback title/description, canonical, fallback logo, and `noindex`; a true HTTP 404 invokes Next `notFound()`.
- Root JSON-LD: `EducationalOrganization` for Universitas Pendidikan Ganesha and `WebSite`. Room detail: `Place` plus `BreadcrumbList`; JSON strings escape `<` before being embedded. Dynamic schema depends on room data and has not been runtime-validated against a live API in this environment.
- `sitemap.js` lists `/`, `/about`, `/rooms` plus non-inactive room records; it uses configured site origin and pagination. `robots.js` disallows private, booking, admin and auth paths and references sitemap. Robots directives are crawler hints, not access control.
- Private pages generally export `noindex,nofollow`; admin route metadata should be checked explicitly before public launch. Sitemap omits all admin/private URLs.
- Static Home/About HTML, their basic metadata and site JSON-LD, robots output, and sitemap XML were inspected in the prior audit. Dynamic room metadata/schema and sitemap rooms were not validated with live data.

### Performance implementation and measurement status

- `next/image` appears in `RoomImage`, `CategoryImage`, landing and About; remote patterns include Unsplash and configured Laravel host. Admin layout still uses a plain `<img>` for its small logo.
- Inter uses `next/font/local`; no third-party scripts or analytics were found. No `next/script` integration exists. Add analytics/AI scripts only after consent/security/performance review.
- CSS includes responsive breakpoints across global and enhancement styles. Actual mobile visual regression was not completed.
- No Lighthouse score, LCP, CLS, or INP is claimed. Prior audit could not reach the local server and did not have Lighthouse installed. Run production-mode measurements on representative public and authenticated routes; field INP requires a deployed URL with CrUX data or equivalent real-user telemetry. Lighthouse lab TBT is a proxy, not INP.

## 8. Design system and reusable UI

The visual identity is a restrained Undiksha/campus blue system. Frequently used CSS colors include deep navy `#173b70`, primary blue `#1f509a`, deeper blue `#0a3981`, pale blue `#d4ebf8`/`#edf2fb`, slate text `#52647b`, muted gray `#8390a1`, green success `#1d7a4a`, amber pending `#b9751a`, and red unavailable `#a94442` / `#b43b3b`. Inter is the bundled typeface. Verify `index.css` and `App.css` tokens before adding new colors; there is no clearly centralized token package.

Reusable components: `Navbar` (public/user notifications/profile actions), `Footer`, `AuthModal`, `RoomImage` and `CategoryImage` (optimized image/fallback), `ProfilePhotoPicker`, `ArrowIcon`, `AdminLayout`, and existing form/button/card/modal class families. `enhancements.css` extends calendars, schedule cards, booking details, admin tables/forms and mobile layouts. Prefer these shared components/classes and preserve keyboard, focus, error, empty, and loading states when extending screens. Do not duplicate auth modal, nav, or upload controls.

Assets include `public/images/undiksha-logo.png`, `gedung-undiksha.jpg`, `ai-assistant-robot.png`, `public/favicon.svg`, and `public/icons.svg`; there are also source assets under `src/assets/` (`hero.png`, unused React logo). Confirm actual usage before replacing/removing assets.

## 9. Environment and local setup

1. Install a Node.js release supported by the installed Next 16. `package.json` does not pin an engine; exact version Needs Verification against the deployment standard.
2. From `frontend/`, install dependencies with `npm install` (or `npm ci` for lockfile reproducibility).
3. Copy `.env.example` to ignored `.env.local`, then set origins for the environment. Local values are frontend `http://localhost:5174` and Laravel `http://localhost:8000`.
4. Configure Laravel CORS/Sanctum stateful domains and session cookie scope for the frontend origin; start the backend and its required database/services.
5. `npm run dev` starts Next on 5174. `npm run lint` runs ESLint. `npm run build` creates production output with Webpack. `npm start` serves the production build on 5174.

| Variable | Used by | Meaning |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Root metadata, canonical base, JSON-LD, sitemap, robots | Absolute public frontend origin; use deployed HTTPS domain in production. |
| `NEXT_PUBLIC_API_BASE_URL` | Browser Axios; server helper fallback | Laravel API origin reachable from browser and Next server. Public prefix means exposed to client bundle; value must be an origin, never a secret. |
| `API_BASE_URL` | Server-side room fetches and image-host config | Laravel origin from Next server; prefer this for server-only configuration. No secret should be placed in this variable either unless code is changed to use a secret-bearing server-only client appropriately. |

No API key, password, token or credential belongs in `.env.example`, source, or any `NEXT_PUBLIC_*` variable.

## 10. Module status matrix

“Tested” refers to observed execution, not existence in source. The preceding post-migration audit passed `npm run lint` and production build and inspected selected generated HTML; live backend and browser session were unavailable.

| Module | Implemented | API Integrated | Tested | Remaining Work |
|---|---|---|---|---|
| App Router / migration | Yes | n/a | Complete and verified (build route registration and dependency scan) | Preserve `legacy-pages` outside Next reserved `pages/`; regression test navigation. |
| Landing/About + basic SEO | Yes | Categories on landing | Complete and verified for build/static HTML basics | Verify production origin and visual layouts. |
| Room list/search | Yes | Yes, public rooms/categories/facilities | Implemented but not fully tested | Verify live SSR HTML, filters, pagination and API failures. |
| Room detail/availability | Yes | Yes | Implemented but not fully tested | Verify real room data, calendar, 404 and image. |
| Room SEO/ISR/sitemap dynamic entries | Yes | Server API reads | Implemented but not fully tested | Test five-minute revalidation and real paginated room IDs. |
| Auth/register/reset/logout | Yes | Yes, Sanctum | Implemented but not fully tested | Live CSRF/cookie, mail reset, login/register/logout, cross-origin deployment tests. |
| User dashboard/history/detail/profile | Yes | Yes | Implemented but not fully tested | Exercise with user account and verify response/resource shapes. |
| Booking and confirmation | Yes | Yes | Partially implemented | Resolve `activity`/document backend mismatch; test conflicts, upload, cancel, history. |
| Notifications | Yes | Yes | Implemented but not fully tested | Test unread count and read actions with session. |
| AI recommendation UI | Yes | Yes, endpoint declared | Partially implemented | Live response/auth/rate-limit/security tests; verify ranking and response schema; no description/requirements text field. |
| Admin dashboard/analytics/bookings/users/facilities | Yes | Yes | Implemented but not fully tested | Test admin-only authorization, data filters, state changes and documents. |
| Admin room management | Yes | Partial | Failed / Needs backend confirmation | Frontend GET list contract absent in inspected backend route list; coordinate endpoint. |
| Responsive UI / accessibility | CSS and interactions exist | n/a | Implemented but not fully tested | Browser/device and accessibility audit. |
| Lighthouse / CWV | Optimization mechanisms exist | n/a | Not measured | Run Lighthouse and field INP after deployment. |

## 11. Verified issues, limitations, and regression risks

### Verified from source / prior inspection

1. **Admin room list contract gap:** `adminService.getAdminRooms()` issues `GET /api/v1/admin/rooms`; the read-only backend route listing inspected during the prior audit showed `POST` for that path but no GET. Room admin list/dashboard requests can fail. Confirm current backend routes before work; frontend cannot safely synthesize an admin inventory from public listing.
2. **Booking data mismatch:** `BookingFlow` sends activity/document fields in multipart request. Prior read-only inspection of Laravel booking request/model/migration showed accepted/persisted fields did not include `activity` or `requirement_file`. UI can therefore suggest extras were submitted although backend may reject or discard them. Backend changes are not part of this handover; coordinate with backend owner before changing contract.
3. **Booking hours are a temporary client default:** `utils/bookingPolicy.js` calls its hours seed-aligned and says replace with effective booking policy API. Client clock rules are not authoritative.
4. **Preview fixture is not production data:** `utils/previewData.js` contains static illustrative rooms/bookings. Ensure no feature silently treats it as API truth.
5. **Unwired demo auth helper:** `demoAuthService.js` uses Vite `import.meta.env.DEV`; not connected to production AuthProvider and should not be enabled as a shortcut.

### Not established / Needs Verification

- Live API availability, account credentials, Sanctum cookie domain/CORS in deployed environments, reset email delivery, all user/admin mutations and upload/download behavior.
- AI endpoint implementation, model/provider behavior, response structure, authorization/rate limits, data retention and safety controls.
- Room image URL shape and serializer fields expected by dynamic metadata/schema.
- Actual ISR stale refresh behavior and unknown/deleted room behavior under live API/cache conditions.
- Admin route-level noindex inheritance, accessibility, responsive browser behavior, production Lighthouse/CWV values.

### Regression-sensitive areas

- Keep auth startup loading semantics: showing protected UI before `/auth/me` finishes can flash private content.
- Maintain Sanctum CSRF bootstrap before mutating/auth calls and preserve Axios `withCredentials`/XSRF behavior.
- Preserve `isAdminUser` compatibility with actual Laravel role serialization; backend remains the authority.
- Keep public server reads separate from cookie-authenticated browser requests. Never serialize private data into static params, metadata, sitemap, or JSON-LD.
- Maintain Asia/Makassar conversions and compare API timestamps consistently; do not casually replace ISO timestamps with local date strings.
- `RoomList` accepts server initial data but then performs client API interactions; preserve data envelope/pagination contract.
- Admin photo save is multi-step (save room, then upload image); handle partial success and avoid telling the admin both steps succeeded if upload failed.
- Do not rename `legacy-pages` to Next's `pages` directory; that would activate/compete with Pages Router.

## 12. Handover workflow for Security + AI work

1. Start with `frontend/src/services/api.js`, `authService.js`, `AuthProvider.jsx`, `app/shell.jsx`, and `utils/roles.js` to understand the browser session and role UX.
2. Read `aiService.js`, `legacy-pages/AIRecommendation.jsx`, `roomService.js`, then confirm the matching Laravel route, request validator, response resource, middleware, rate limits, and AI service configuration with the backend owner.
3. Add API methods in the appropriate existing domain service; keep components focused on state/rendering. Reuse `getApiErrorMessage` for booking-style API messages where appropriate.
4. For a public SEO page, keep data fetching in a Server Component and use a clearly bounded server-only helper. For state, browser APIs, hooks, or cookie-authenticated Axios, use a Client Component. Do not mark the root tree client-only without need.
5. Keep route metadata and visible content consistent. Any structured data must be derived from the same sanitized record shown on the page; escape JSON-LD and avoid private/user-specific schema.
6. Require the backend to authorize each endpoint and validate every field. Client role checks, hidden buttons, and robots directives are not security controls.
7. Never expose AI provider credentials in browser code, `NEXT_PUBLIC_*` variables, source maps, logs, or client error messages. Route AI calls through an authorized backend integration.
8. Coordinate contract changes before altering booking documents, activity descriptions, admin room management, or AI request fields. Preserve the current app design and shared components.

### Mermaid feature dependency map

```mermaid
flowchart LR
  AuthModal --> AuthProvider --> authService --> Axios
  Navbar --> AuthProvider
  Navbar --> notificationService --> Axios
  RoomList --> roomService --> Axios
  RoomDetail --> roomService
  Dashboard --> bookingService
  Dashboard --> roomService
  BookingFlow --> bookingService
  BookingHistory --> bookingService
  Profile --> profileService --> Axios
  AIRecommendation --> aiService --> Axios
  AIRecommendation --> roomService
  AdminScreens --> adminService --> Axios
  Axios --> Laravel[Laravel API / Sanctum]
  PublicRoomRoutes[SSR/ISR room routes] --> roomData[server room-data helper]
  roomData --> Laravel
```

## 13. Evidence and follow-up test checklist

Prior audit command results recorded in `frontend/POST_MIGRATION_AUDIT.md`: `npm run lint` passed; `npm run build` passed; `php artisan route:list --path=api --except-vendor --json` was used read-only to inspect backend routes; local `localhost:8000` API was connection-refused; browser access to local Next server timed out; Lighthouse was unavailable and no metric was claimed. Static Home/About HTML, JSON-LD syntax, robots and sitemap output were inspected. These are historical run results, not a fresh execution in this documentation-only task.

Before handover sign-off, run against a reachable local/staging system:

- Public HTTP source checks: `/`, `/about`, `/rooms`, existing `/rooms/{id}`; verify visible content and metadata before hydration; check canonical/OG/Twitter absolute URLs and JSON-LD against rendered values.
- ISR: request detail, update record, verify fresh value after revalidation window; add an ID omitted at build and verify on-demand render; delete/disable an ID and verify defined 404 behavior.
- Sitemap/robots: verify all active public room IDs across pages, production host, exclusion of private/admin routes and asset access.
- Auth: register, login, `/auth/me`, refresh persistence, logout, expired session, CSRF failure, CORS/cookie behavior; user and admin role navigation plus direct API authorization.
- Feature regression: search/filter/calendar, booking submit/conflict/cancel/history/detail, profile update/photo/password, notification read actions, room/facility/user/booking admin, photo/doc viewing, mobile layout.
- AI: facility fetch, valid/invalid/future dates, empty results, timeout, 401/403/422/429/5xx, malformed output and excessive input.
- Run `npm run lint`, `npm run build`, accessibility checks, and Lighthouse for public routes. Record actual scores/LCP/CLS/TBT and field INP source; do not estimate them.

## 14. First files to read

| Priority | File | Why first |
|---:|---|---|
| 1 | `frontend/src/services/api.js` | Credentialed Axios configuration, base URL, XSRF. |
| 2 | `frontend/src/services/authService.js` | CSRF bootstrap and complete auth endpoint usage. |
| 3 | `frontend/src/contexts/AuthProvider.jsx`, `frontend/src/app/shell.jsx` | Session restore, route gating, redirects, role-aware navigation. |
| 4 | `frontend/src/utils/roles.js` and `frontend/src/layouts/AdminLayout.jsx` | Role representation and frontend-only admin UX. |
| 5 | `frontend/src/services/aiService.js`, `frontend/src/legacy-pages/AIRecommendation.jsx` | Existing AI payload, validation, loading/errors and result assumptions. |
| 6 | `frontend/src/services/bookingService.js`, `frontend/src/legacy-pages/BookingFlow.jsx` | Booking mutation and the known backend field mismatch. |
| 7 | `frontend/src/services/adminService.js`, `frontend/src/legacy-pages/adminpages/AdminPages.jsx` | Admin API contracts and the room-list endpoint gap. |
| 8 | `frontend/src/app/room-data.js`, `frontend/src/app/rooms/[roomId]/page.jsx` | Public server fetch, metadata, JSON-LD, ISR and 404 behavior. |
| 9 | `frontend/src/app/layout.jsx`, `frontend/src/app/sitemap.js`, `frontend/src/app/robots.js` | Global SEO, structured data and crawler metadata. |
| 10 | `frontend/src/index.css`, `frontend/src/App.css`, `frontend/src/styles/enhancements.css` | Existing global visual language and responsive rules. |

