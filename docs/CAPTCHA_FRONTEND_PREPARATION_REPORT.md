# CAPTCHA Audit & Frontend Preparation Report

## 1. CAPTCHA status before changes

The backend and frontend had no CAPTCHA implementation. Backend source contained no Turnstile/provider integration, site key or secret configuration, Siteverify call, token validation, or auth endpoint enforcement. Frontend auth forms did not render a challenge or send a token. Existing auth rate limiting is separate and was not treated as CAPTCHA.

## 2. Backend audit findings

The following endpoints exist and currently lack CAPTCHA validation:

- `POST /api/v1/auth/login` — `LoginRequest` validates email/password only.
- `POST /api/v1/auth/register` — `RegisterRequest` validates account fields only.
- `POST /api/v1/auth/forgot-password` — validates email only.

No backend files were changed. Until server-side Siteverify validation is added, the frontend widget does **not** protect these endpoints from direct API requests.

## 3. Frontend changes

- Added an explicit Turnstile widget component for the React SPA. It loads Cloudflare's official script, reads the public site key from Vite env, reports loading/error/expired state, exposes reset, and passes challenge action context.
- Added the widget to Login, Register, and Forgot Password. The submit button stays disabled until a token exists. The token is cleared and the challenge reset after each auth request or auth failure.
- Added `captcha_token` to the existing Login, Register, and Forgot Password payloads. Existing email/password fields, response handling, Sanctum CSRF bootstrap, Axios cookies, and credentials remain in place.
- Added responsive, existing-style auth widget/error styling.
- Added the blank `VITE_TURNSTILE_SITE_KEY` entry to `frontend/.env.example`; no secret is present in frontend configuration or source.

## 4. Files changed or added

- `frontend/.env.example`
- `frontend/src/App.css`
- `frontend/src/components/AuthModal.jsx`
- `frontend/src/components/TurnstileWidget.jsx` (new)
- `frontend/src/contexts/AuthProvider.jsx`
- `frontend/src/services/authService.js`
- `docs/CAPTCHA_BACKEND_HANDOVER.md` (new)
- `docs/CAPTCHA_FRONTEND_PREPARATION_REPORT.md` (new)

No backend source, route, middleware, or configuration was modified. No package/dependency was added.

## 5. Environment variables

- Frontend: `VITE_TURNSTILE_SITE_KEY` — public Cloudflare site key. Supply a development/test key locally and a production site key in the frontend deployment environment.
- Backend: `TURNSTILE_SECRET_KEY` — required secret, to be configured only by the backend owner in backend environment/secret storage. It must never use a `VITE_` prefix.
- Optional backend hardening: `TURNSTILE_EXPECTED_HOSTNAME` for hostname validation.

The current workspace does not contain a site key value. With the value unset, the form intentionally remains unable to submit because no token can be obtained.

## 6. Backend work still required

The backend owner must add required `captcha_token` validation and fail-closed Siteverify verification to Login, Register, and Forgot Password; configure `TURNSTILE_SECRET_KEY`; optionally enforce expected hostname and action; and return the documented `CAPTCHA_FAILED`/`CAPTCHA_UNAVAILABLE` error shape. See [CAPTCHA_BACKEND_HANDOVER.md](CAPTCHA_BACKEND_HANDOVER.md) for details and a test plan.

## 7. Validation

- `npm run lint` — passed with no errors or warnings.
- `npm run build` — passed.
- Frontend source search found no Turnstile secret variable/value. Only the public `VITE_TURNSTILE_SITE_KEY` name and `captcha_token` request field are present.
- Payload compatibility was checked statically: existing auth properties and CSRF/Sanctum/Axios behavior are retained; `captcha_token` is an additive property.
- Backend runtime verification and browser challenge testing were not possible because the backend does not yet verify CAPTCHA and no site key is configured. End-to-end CAPTCHA success is therefore **not confirmed**.
