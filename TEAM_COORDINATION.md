# Team Coordination

Work is divided by ownership. Backend source review was read-only; all implementation changes in this task are in `frontend/`. Do not edit another member's files without an explicit handoff.

| Task | Owner | Priority | Dependency / handoff |
|---|---|---:|---|
| Admin/user route separation | Me | High | Frontend only; API authorization remains Friend C's verification. |
| Booking Management UI and live summary | Me | High | Existing admin bookings and analytics summary API. |
| Room photo rendering/fallback and upload flow | Me | High | Existing `image_url` and photo upload contract; admin inventory list blocked on Friend A GET endpoint. |
| Dynamic booking hours and timezone | Me + Friend A | High | Friend A exposes/enforces effective policy and date semantics; then Me removes seed fallback and binds UI to response. |
| Authentication API and response consistency | Friend A | High | Current frontend handles `meta.message` and `message`. Coordinate payload changes before release. |
| Booking transaction, locking, and deadlock strategy | Friend A | Critical | Standardize room-first lock ordering and supported DB engine; Friend C concurrency tests. |
| Admin room listing API | Friend A | High | Add paginated GET `/api/v1/admin/rooms` with status/search; required by existing frontend screen. |
| Booking activity/document persistence and booking image serialization | Friend A | High | Decide schema/contract; current frontend sends activity/file but API ignores them and booking room omits image URL. |
| Requirement document storage and admin preview/download contract | Friend A | High | Frontend detail panel is ready to render API-provided documents; persistence, metadata, authorized URLs and explicit empty array are missing. Friend C reviews access control before release. |
| Room/facility management API | Friend A | High | Existing mutation endpoints; admin room listing is the missing part. |
| AI recommendation/search API | Friend A | High | Ensure strict DB availability and safe malformed parser behavior. |
| Auth/session deployment security | Friend C | Critical | Verify rate limiter, session cookie/CORS/CSRF config without sharing secrets. |
| API authorization, IDOR, permissions | Friend C | Critical | Verify role middleware and model policies; decide permission enforcement model with Friend A. |
| AI security audit | Friend C | High | Validate prompt-injection resistance, parser output, API key handling, timeouts and quotas. |
| Booking concurrency testing | Friend C | Critical | Run only after Friend A locking implementation and target DB are available. |
| API integration testing | Friend C + Me + Friend A | High | Freeze API response/error/timezone contracts first. |
| End-to-end testing | Friend C + Me + Friend A | High | Requires integrated deployment, test accounts and working storage/AI setup. |
| Room photo population | Admin / Friend A coordination | Medium | Source tree has no verified room photos; room owners/admin provide genuine photos. Frontend fallback is explicitly labelled illustration. |
| Analytics denominator/policy consistency | Friend A | Medium | Current analytics hardcodes 14 operating hours/day; tie it to effective policy. |

## Recommended sequence

1. **Friend A** publishes API contracts for admin room index, booking policy, booking fields, error envelope, and date boundaries. Keep changes in backend ownership.
2. **Friend C** reviews authorization, session/CORS/CSRF, permission model, AI provider settings, and DB engine assumptions. Do not read or paste secrets into reports.
3. **Me** updates frontend services and schedule/date UI against the agreed contracts; keep the current route guard and use the existing photo endpoint.
4. **Friend A + C** run booking concurrency and rollback scenarios on the actual supported DB engine.
5. **All three** run the numbered E2E scenarios against an integrated test environment and record actual outcomes separately from static review.

## Change boundaries

- Me: `frontend/` only.
- Friend A: backend routes/controllers/requests/models/migrations/config under backend ownership.
- Friend C: audit and test artifacts/config review; coordinate any security code fix with its owning member.
- Root reports are coordination artifacts. Update only the report section owned by the author, and do not put credentials or personal production data in them.
