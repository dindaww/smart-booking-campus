# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## Frontend and backend API contract notes

### Admin audit

The backend seeds exactly two roles (`admin`, `user`) and gives the seeded `admin` role four permission records: `rooms.manage`, `bookings.approve`, `users.manage`, and `analytics.view`. However, the actual route middleware protects the entire `/api/v1/admin/*` group with `role:admin`; it does not enforce those permission records individually. There is one admin role level in the seed data. Admin login returns role names, and the frontend redirects admins to `/admin`. `AdminLayout` waits for session restoration and denies the shell to missing/non-admin users. Server-side `auth:sanctum`, active-account, and admin-role middleware remain the enforcement boundary. Backend returns 401 for unauthenticated requests and 403 for missing role/inactive accounts.

The backend allows admin room/facility CRUD and photo upload, pending booking approval/rejection, user listing/status/role updates, and analytics summary/room utilization. Booking decisions only apply to pending bookings; approval can return 409 for a conflict. A room with booking records cannot be deleted (409; set it inactive instead). A facility assigned to rooms cannot be deleted (409). The admin user endpoints reject self-suspension/deactivation with `SELF_STATUS_LOCK` and removal of the admin role from the current account with `SELF_ROLE_LOCK`. The frontend now exposes user management with self-lock-aware controls and analytics based on the existing endpoints. It does not create a separate permissions model.

`GET /api/v1/admin/rooms` is still absent (a local GET returned 405; the path currently supports admin POST/PUT/DELETE/photo operations). The admin UI calls it for the room list and overview; the public `/api/v1/rooms` only returns active rooms, so it is not used as a replacement. Add a paginated admin room list returning room fields, status, facilities, and pagination metadata, with `q`, `status`, and page/per-page filters matching the current UI. Room create/update/delete/photo routes are present and admin guarded. Local JSON requests to admin users, bookings, and analytics endpoints returned 401 without a session, as expected.

`GET /api/v1/facilities` returns facility records without `rooms_count`; the admin UI no longer displays a false zero count. If room usage counts are needed, return that field or add a usage summary. Facility deletion currently returns 409 `FACILITY_IN_USE` when associations exist.

The admin booking list returns serialized booking records with `public_ref`; the status update response uses `reference`. The UI now maps `reference ?? public_ref`. The booking model/controller expose `purpose` but no `activity` or `requirement_file`; the admin table uses purpose and does not claim a document exists. Booking list supports `q`, `room_id`, `from`, `to`, status, and pagination; frontend search/date/room-ID/status filters use those fields. The admin endpoint only allows decisions from pending to approved/rejected; it does not expose admin cancellation.

`GET /api/v1/admin/analytics/summary` and `/analytics/rooms` exist and feed the new Analytics page. Utilization is calculated by the backend using a fixed 14 operating hours/day (07:00–21:00), as stated in its `metric_definition`; the frontend displays that definition. The seeded `analytics.view` description mentions logs, but there is no admin activity-log route. A logs page would need an admin-guarded, paginated endpoint with filter and response contracts.

The recommendation page uses `GET /api/v1/facilities` and `POST /api/v1/ai/room-recommendations`. Backend inspection found no activity-type catalog endpoint or activity-type model/seed list. The recommendation endpoint accepts `activity_type` as an optional string, but the frontend does not invent dropdown values. To populate this select, provide a catalog endpoint such as `GET /api/v1/activity-types` with `{ data: [{ id, name }] }`. The form's optional description is not sent because the current recommendation validator does not accept it; add an optional `description` string to the recommendation request contract if it should affect results.

The local Vite proxy correctly forwards `/api` and `/sanctum` to `http://127.0.0.1:8000`. Read-only local requests to `/api/v1/facilities` and `/api/v1/rooms` returned HTTP 200, taking approximately 2.0 s and 1.8 s respectively in this environment. That response time contributes to perceived loading and is outside frontend rendering. Opening the recommendation route requests facilities only; the form renders while they load. A module-level in-flight request is shared across React Strict Mode's development effect replay to avoid a duplicate facilities request. The recommendation POST is issued once per submit; the button is locked during the request. Facility and recommendation requests have 10 s and 20 s timeouts to prevent indefinite loading. The authenticated recommendation POST was not separately benchmarked.

The recommendation form uses `GET /api/v1/facilities` and `POST /api/v1/ai/room-recommendations`. There is no activity-type catalog endpoint or seeded activity-type model in the current backend. The recommendation API accepts `activity_type` as an optional string, but the frontend does not invent dropdown choices. To enable the dropdown, add a catalog endpoint such as `GET /api/v1/activity-types` returning `{ data: [{ id, name }] }`. The current recommendation request validator also has no `description` field, so the new optional description is displayed but intentionally excluded from the request; add an optional string field to that contract if recommendations should use it.

The local Vite proxy is configured to forward `/api` and `/sanctum` to `http://127.0.0.1:8000`. A read-only local check returned HTTP 200 for `/api/v1/facilities` and `/api/v1/rooms`; measured round trips were about 2.0 s and 1.8 s respectively in this environment. That points to local API/backend response time as a contributor, rather than a blocked React render. Opening the recommendation page triggers the facilities GET; the form itself renders while that request is pending. React Strict Mode can replay effects in development, so the in-flight facility request is shared across the replay. The recommendation POST is sent once per submission and the submit button is disabled while it runs. Facility and recommendation requests now have 10 s and 20 s timeouts so loading cannot remain indefinite. The authenticated recommendation POST was not benchmarked separately.

The dashboard calendar uses `GET /api/v1/rooms` with a selected-day `start_at`, `end_at`, and `per_page` to check whether each active room has a conflict at any point that day. The response's `is_available` field is the source of this day-wide status; booking submission still performs its own conflict check.

The frontend also calls `GET /api/v1/admin/rooms`, but this route is not currently registered in `backend/routes/api.php`. The admin room list needs a paginated admin endpoint that returns active, maintenance, and inactive rooms with room fields, facilities, and `rooms_count` where available. Until that endpoint exists, admin room management and the admin overview cannot load their room data.

`GET /api/v1/rooms/schedule` is not registered. For the requested full daily timeline, implement `GET /api/v1/rooms/schedule?date=YYYY-MM-DD` (authenticated if booking details are private). A useful response contract is `{ data: { date, operating_hours: { start_at, end_at }, rooms: [{ id, name, building, capacity, status, bookings: [{ start_at, end_at, status }] }] } }`. Include all relevant room statuses (`active`, `maintenance`, `inactive`) and actual pending/approved booking intervals. The frontend can then calculate free periods only within backend-provided operating hours and offer booking links with the selected interval. The current UI lists active rooms and, on room expansion, loads that room's actual occupied intervals through the existing availability endpoint. It cannot label gaps as available or show bookable time slots until the operating-hour contract is available.

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
