# Smart Campus Room Booking — Full Frontend Audit

**Audit type:** Static source review with production build and ESLint. No application code was changed for this audit; this report is the only new deliverable. Backend files were read for API contract comparison only. No authenticated live API session, seeded database, or production configuration was available, so runtime behavior is not claimed as verified.

## 1. Executive Summary

The frontend has a clear route split, reusable API services, session-cookie/CSRF configuration, request loading/error states on most data pages, and a production build that currently succeeds. Static inspection found several important unfinished or mismatched flows:

- The Landing Page's prominent Search Rooms form does not use its fields; it opens the login modal for all users, including authenticated users.
- Room Management calls an admin room-list endpoint that is not registered in the backend routes, so the admin list and its Edit links cannot be reached through the normal screen.
- The booking UI requires a requirement file and activity type, but the backend booking request/model/schema do not persist either field; admin/user detail responses cannot return documents.
- Booking confirmation depends on router navigation state and is lost on refresh.
- Booking time creation uses the browser's local timezone while other pages use Asia/Makassar or an explicit `+08:00`; Dashboard timestamp formatting also uses browser timezone.
- Booking History displays only the API's first page (default 10) and has no pagination controls.
- User-facing and admin analytics summaries can show zero or stale values after a failed request, which can look like real data.

Static source review cannot establish browser console cleanliness, actual responsive appearance, valid image delivery, successful upload/download, authentication persistence against a running server, or race behavior. These remain unverified.

## 2. Pages and Routes Audited

Routes from `frontend/src/App.jsx`:

| Route | Page/component | Access |
|---|---|---|
| `/` | Landing Page | Public; admin redirected to `/admin` |
| `/login`, `/register`, `/reset-password` | Landing Page plus AuthModal | Public aliases; modal mode follows path |
| `/about` | About Page | Public |
| `/rooms` | Room Listing | Public |
| `/rooms/:roomId` | Room Detail and availability | Public |
| `/dashboard` | User Dashboard/calendar | Authenticated user |
| `/booking/new/:roomId` | Booking Flow | Authenticated user |
| `/booking/confirmation` | Booking Flow confirmation | Authenticated user; router state required |
| `/bookings` | Booking History | Authenticated user |
| `/bookings/:bookingId` | Booking Detail | Authenticated user |
| `/profile` | Profile and profile photo | Authenticated user |
| `/ai-recommendation` | AI Room Recommendation | Authenticated user |
| `/admin` | Admin Dashboard | Admin role in frontend and backend middleware |
| `/admin/rooms` | Room Management | Admin; API list route missing |
| `/admin/rooms/new` | Add Room | Admin |
| `/admin/rooms/:roomId/edit` | Edit Room | Admin |
| `/admin/facilities` | Facility Management | Admin |
| `/admin/bookings` | Booking Management and booking detail modal | Admin |
| `/admin/users` | User Management | Admin |
| `/admin/analytics` | Analytics | Admin |
| `*` | 404 page | Admin redirected to `/admin` |

## 3. Findings

| ID | Halaman/Modul | Temuan | Dampak | Prioritas | Rekomendasi |
|---|---|---|---|---|---|
| FE-01 | Landing Page — `src/pages/LandingPage.jsx` (search controls around lines 80–145) | Room type/date/time inputs are uncontrolled and never read; Search Rooms calls `onLoginClick` instead of navigating with the selected filters. The same handler is used by Start Booking even when a user is already signed in. | Main discovery action ignores user input and sends signed-in users back to authentication. | HIGH | Wire search to Room Listing with validated query state; choose `/dashboard` or `/rooms` for authenticated users. Keep login gating only for actions that actually require it. |
| FE-02 | Room Management — `src/services/adminService.js::getAdminRooms`; `backend/routes/api.php` | Frontend calls `GET /api/v1/admin/rooms`; backend registers only POST/PUT/DELETE/photo under admin rooms. | Admin inventory request returns method-not-allowed; list, search, and access to Edit links are blocked. Public room listing is not a valid substitute because it omits non-active rooms. | HIGH — Backend dependency | Friend A adds authorized, paginated admin room index with `q`, `status`, stable response data/meta; then verify Add/Edit/Delete from the list. |
| FE-03 | Booking Flow and booking APIs — `src/pages/BookingFlow.jsx`; `StoreBookingRequest.php`, `Booking.php`, booking migration, `BookingController::formatBooking` | Booking form requires and sends `activity` and `requirement_file`. Backend validation, model fillable fields, schema, and serializers support neither. Requester `name` input is also not included in the POST payload; server derives the user from the authenticated session. | User can believe activity, document, or edited requester name was saved when it was not; UI confirmation/detail cannot show persisted values. | HIGH — Backend/API contract | Agree and implement validation/persistence/serialization and authorized file storage before presenting these fields as saved. Otherwise align frontend controls with the supported contract. Document file type/size rules from the server, not only browser checks. |
| FE-04 | Admin Booking Detail — `src/pages/adminpages/AdminPages.jsx::BookingDetailDialog`; `AdminBookingController::index` | Detail modal supports `requirement_documents`/`requirement_files`/`requirement_file` URLs, but current backend list response and booking schema provide no document data or preview/download endpoint. The modal correctly reports unavailable response data instead of fabricating files. | Preview/Download cannot work for actual bookings until storage and authorization URLs exist. | HIGH — Backend dependency | Friend A provides persisted document metadata and owner/admin-authorized preview/download URLs; return explicit `[]` for no documents. Friend C reviews IDOR/private file access. |
| FE-05 | Booking Confirmation — `src/pages/BookingFlow.jsx::BookingConfirmation` | Confirmation reads only `location.state?.booking`. Reloading `/booking/confirmation` or opening it directly loses the object and shows “confirmation unavailable.” | Successful confirmation is not refresh-safe and cannot be bookmarked/shared. | MEDIUM | Navigate using persisted booking ID/reference and load it via the authenticated booking detail endpoint; retain a safe fallback for unavailable records. |
| FE-06 | Booking Flow, Dashboard, Analytics, notifications | Booking Flow parses selected date/time with `new Date(date + time)` in the browser's current timezone, then submits UTC. Dashboard and Navbar use default browser timezone to display API UTC timestamps, while Booking History/Detail/Admin explicitly use Asia/Makassar. Admin analytics date inputs are also constructed in local timezone. | A user outside UTC+8 may submit a different hour than selected and see dates/times shift across screens; date filters can disagree at midnight. | HIGH | Use one explicit campus timezone utility for date construction, date input keys, API bounds, and display. Coordinate date-only API semantics and booking policy timezone with Friend A. |
| FE-07 | Booking hours and room schedule — `src/utils/bookingPolicy.js`, `BookingFlow.jsx`, `RoomDetail.jsx`; backend `SystemSetting.booking_policy` | Frontend uses a static 07:00–21:00 fallback matching current seed. No endpoint provides the current editable policy and booking validation does not enforce the setting. Room Detail marks unoccupied hourly slices as selectable using that fallback. | UI can drift from administrator-configured hours and may offer slots the backend policy does not permit. | HIGH — Backend dependency | Friend A exposes/enforces effective policy; frontend reads it and does not offer bookable slots if the policy is unavailable. |
| FE-08 | Booking History — `src/pages/BookingHistory.jsx`, `bookingService.getBookings` | UI ignores pagination metadata and renders only returned `data`; backend default is 10 items. | Users with more than 10 bookings cannot reach older records from this page. | MEDIUM | Add page state/navigation using response `meta`, or use a deliberately bounded “recent” label and link to a paginated history view. |
| FE-09 | User Dashboard — `src/pages/Dashboard.jsx::loadSummary` | On any summary request failure, code sets every count to zero and recent bookings to empty while also showing an error. | Zero and “no booking requests” can be misread as actual account data instead of a failed load. | MEDIUM | Preserve `summary === null` or track error separately; show unavailable values and suppress the no-bookings empty state after request failure. Add retry. |
| FE-10 | Room Listing — `src/pages/RoomList.jsx` | Building filter choices are derived from the current paginated `rooms` array (`useMemo`), not from all buildings. | A building absent from the current page cannot be selected; changing filters can change available options unexpectedly. | MEDIUM | Populate the building filter from a complete metadata endpoint or backend-supported distinct-values response; keep the selection independent of the current page. |
| FE-11 | AI Recommendation — `src/pages/AIRecommendation.jsx` | `activityOptions` is permanently `[]`, disabling its select; the description field is explicitly not sent. Backend supports an optional `activity_type`, but UI currently sends it as undefined. | Activity-based requests cannot express activity type; description field collects text with no effect on results. | MEDIUM | Replace the disabled select with an input or obtain real activity options; remove description or connect it only after backend accepts it. Keep UI copy consistent with actual request fields. |
| FE-12 | Analytics/Admin summary states — `src/pages/adminpages/AdminAnalytics.jsx`, `AdminPages.jsx` | Optional room categories fail silently; analytics initial load can render no content beyond error. Admin Booking summary renders ellipses/dashes but has no retry. | User cannot recover some failed filter/summary lookups without reload; errors are not consistently actionable. | LOW | Add explicit retry/empty filter state and preserve the rest of the page when optional metadata fails. |
| FE-13 | Authentication registration — `src/services/authService.js::register` | Registration succeeds on backend before a second logout call. A non-401 logout network/server error is rethrown and returned as “registration failed.” | Account may be created even though UI says failure; retry then hits duplicate email. | MEDIUM | Separate registration result from session cleanup result. Show “account created; session cleanup failed” and reconcile session state rather than reporting creation failure. |
| FE-14 | Profile photo preview — `src/components/ProfilePhotoPicker.jsx` | Object URLs from `URL.createObjectURL` are not revoked after cancel, successful upload, or closing the backdrop. | Repeated photo previews retain browser blob URLs until page teardown. | LOW | Track/revoke the prior object URL on replacement, cancel, success, and unmount. |
| FE-15 | Unused/demo assets — `src/utils/previewData.js`, `src/services/demoAuthService.js` | Static preview room/booking data and a demo auth service have no imports in the frontend runtime. The preview data includes remote Unsplash URLs. | Currently no runtime effect, but stale samples can be accidentally wired back in and mistaken for live API data. | LOW | Confirm with project owner that they are retired, then remove or label/archive them in a later cleanup change. |
| FE-16 | Room detail / browser validation — `src/pages/RoomDetail.jsx`, `src/pages/BookingFlow.jsx` | Empty `finally` handlers remain in room detail requests; Room Detail can show past same-day slots as available because slot rendering does not compare slot time with campus current time. Final server validation prevents invalid booking. | Dead code adds noise; users can enter a slot that has already passed and only learn at submission. | LOW | Remove empty handlers and disable elapsed same-day slots using campus time. Keep server conflict/policy validation authoritative. |
| FE-17 | Booking history/detail refresh | History fetch effect does not set loading on status filter changes; it can show old rows during the new request. Admin decision reloads its own list; user status changes appear only after the next user API fetch/route visit (no live refresh). | Brief stale list state and no real-time status updates. | LOW | Set loading when filter changes and optionally refresh when returning from detail; do not imply live updates unless polling/websocket exists. |

## 4. Frontend–Backend Integration Inventory

### Matched by static route/service comparison

- Auth: CSRF cookie, login, register, forgot/reset password, current user, logout.
- Public catalog: room categories, facilities, room list/detail, room availability.
- User: profile read/update/password/photo, booking create/list/detail/cancel, notification list/read/read-all.
- AI recommendation: `POST /api/v1/ai/room-recommendations`.
- Admin: bookings list/status, users list/status, analytics summary/rooms, room POST/PUT/DELETE/photo, facility POST/PUT/DELETE.

The Axios client uses cookie credentials and XSRF support, consistent with the Laravel Sanctum session approach. No bearer token is expected by this frontend client.

### Mismatches and missing contracts

1. `GET /api/v1/admin/rooms` is called but not routed.
2. Booking form `activity` and `requirement_file` are not persisted/returned by the backend booking contract.
3. Booking serializers/list response have no requirement document metadata or authorized file links.
4. Booking times/policy use mixed local/browser and fixed Asia/Makassar assumptions; effective booking policy is not available through API.
5. Booking History does not consume backend pagination metadata.
6. Landing Page search has no API call and does not pass the entered values to Room Listing.
7. AI recommendation's description is not sent; activity type cannot be set by the user although the API supports it.

## 5. UI/UX and Responsive Review

- Existing color variables/classes broadly use the project blue palette and common form/card styles. No overall redesign is indicated by this static audit.
- Room and booking tables use horizontal scrolling wrappers; responsive CSS breakpoints exist. The booking detail dialog has a viewport height cap and small-screen single-column details.
- Actual desktop/tablet/mobile rendering was **not visually tested**. CSS source inspection is not proof against clipping, overlap, or touch target problems.
- Landing Page room category/workspace images are hard-coded Unsplash URLs, not room records. Image failure falls back to a campus building image for every category; availability and long-term remote image delivery were not verified.
- RoomImage uses backend `image_url` with a local category-colored illustration fallback on listing/detail/dashboard/booking views. The fallback is labelled as an illustration on room detail; image URL availability itself was not live-tested.
- Admin Room form presents existing/new preview and upload error text, and reuses existing update/photo endpoints. Normal navigation into the edit list remains blocked by FE-02.

## 6. Frontend Security Notes

- Admin/user route guards provide UX separation, not authorization. Backend Sanctum/active/role middleware and booking policies must continue enforcing all protected API operations.
- React renders API strings as text (no raw HTML injection observed in reviewed screens). External new-tab links reviewed include `rel="noreferrer"`.
- Client-side file MIME/size checks are usability only; backend must validate content, size, storage access, and ownership for room/profile/requirement uploads.
- Document preview/download must use booking-scoped authorization; no URL should be inferred from a filename or booking ID.
- No frontend secret or API key was observed in the reviewed client service files. No dependency/security vulnerability scan was run.

## 7. SEO, Accessibility, and Code Quality

- `PageMetadata` updates document title, description, `og:title`, `og:description`, and `og:image` in place; it upserts existing nodes instead of creating duplicates. Room Detail supplies room-specific title/description/image after data loads. Runtime social crawler behavior and browser navigation were not tested.
- Most form inputs are wrapped in labels; tables have headings, modals use dialog roles, and image fallbacks exist. Focus trapping/restoration is not consistently implemented for all modals; keyboard interaction was not tested.
- `previewData.js` and `demoAuthService.js` are currently unreferenced. No TypeScript type-check script is configured.
- Some pages use empty catch/finally blocks for optional metadata or no-op cleanup; not all network errors surface as retryable states.

## 8. Verification Results

| Check | Result | Evidence / limitation |
|---|---|---|
| Production build | **Passed** | `npm run build` (Vite production bundle completed successfully during this audit). |
| ESLint | **Passed** | `npm run lint` completed successfully during this audit. |
| Automated tests | **Not available** | `frontend/package.json` defines `dev`, `build`, `lint`, and `preview`; no test script is configured. |
| Type check | **Not available** | No TypeScript compiler/type-check script is configured. |
| Runtime route/API tests | **Not run** | Requires running backend, session/CSRF configuration, database, and valid user/admin accounts. |
| Browser console and responsive visual checks | **Not run** | No browser QA session was performed in this audit. |
| Image and document delivery | **Not verified live** | Requires accessible backend storage and real records/files. |

## 9. Incomplete Features / Backend Handoffs

- Admin room index: add `GET /api/v1/admin/rooms` with active and inactive inventory plus pagination/search/status filters.
- Requirement documents: validate/store uploaded file(s), return document metadata in booking responses, and provide owner/admin-authorized preview/download URLs; return an explicit empty array when none exist.
- Booking activity: either persist/return the activity field or stop presenting it as captured.
- Booking policy: expose effective timezone/open/close/pending-hold/overnight settings and enforce them server-side.
- Confirm with Friend A whether the target DB and date filter API contract use Asia/Makassar bounds consistently.

## 10. Recommended Fix Order and Files

1. **HIGH — Backend/API contract:** `backend/routes/api.php`, admin room controller, booking request/model/migration/serializer, booking document storage/routes. These are backend-owned; do not fix from the frontend without agreement.
2. **HIGH — User booking integrity:** `frontend/src/pages/BookingFlow.jsx`, `frontend/src/utils/campusTime.js`, `frontend/src/utils/bookingPolicy.js`, `frontend/src/pages/Dashboard.jsx`. Align timezone, saved fields, policy, and refresh-safe confirmation after contracts are agreed.
3. **HIGH — Landing Page:** `frontend/src/pages/LandingPage.jsx`, `frontend/src/pages/RoomList.jsx`, `frontend/src/App.jsx`. Implement a functional search/navigation path and preserve signed-in UX.
4. **MEDIUM — History and summaries:** `frontend/src/pages/BookingHistory.jsx`, `frontend/src/pages/Dashboard.jsx`, `frontend/src/pages/adminpages/AdminAnalytics.jsx`, `frontend/src/pages/adminpages/AdminPages.jsx`.
5. **MEDIUM/LOW — Filters and cleanup:** `frontend/src/pages/RoomList.jsx`, `frontend/src/components/ProfilePhotoPicker.jsx`, `frontend/src/services/authService.js`, unused demo/preview files after owner confirmation.
6. Run browser/API end-to-end checks only after the backend contracts and test environment are available; record actual results separately from this static report.
