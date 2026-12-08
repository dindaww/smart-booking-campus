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

The following files were added or updated during the initial frontend-preparation work:

- `frontend/.env.example`
- `frontend/src/App.css`
- `frontend/src/components/AuthModal.jsx`
- `frontend/src/components/TurnstileWidget.jsx` (new)
- `frontend/src/contexts/AuthProvider.jsx`
- `frontend/src/services/authService.js`
- `docs/CAPTCHA_FRONTEND_PREPARATION_REPORT.md` (new)

Backend verification and handover documentation were added afterward; see [CAPTCHA_BACKEND_HANDOVER.md](CAPTCHA_BACKEND_HANDOVER.md) and `CHANGELOG_LAPORAN.md`.

## 5. Environment variables

- Frontend: `VITE_TURNSTILE_SITE_KEY` — public Cloudflare site key, configured in the local frontend environment and required in the frontend deployment environment.
- Backend: `TURNSTILE_SECRET_KEY` — secret configured only in backend environment/secret storage. It must never use a `VITE_` prefix.
- Optional backend hardening: `TURNSTILE_EXPECTED_HOSTNAMES` for an exact comma-separated hostname allowlist.

The public site key is configured in this local workspace from `frontend/.env.example`. Production deployment still needs the matching public site key and secret configured in the respective frontend and backend environments.

## 6. Backend implementation and deployment

Backend verification has now been implemented on branch `fix/backend-security-and-api-contracts`: Login, Register, and Forgot Password require `captcha_token` and use fail-closed Siteverify validation with expected-action checks. Optional hostname allowlisting is available through `TURNSTILE_EXPECTED_HOSTNAMES`. See [CAPTCHA_BACKEND_HANDOVER.md](CAPTCHA_BACKEND_HANDOVER.md) for configuration and API errors. Deployment still needs the paired site/secret keys and allowed hostname configured in Cloudflare and the runtime environments.

## 7. Validation

- `npm run lint` — passed with no errors or warnings.
- `npm run build` — passed.
- Frontend source search found no Turnstile secret variable/value. Only the public `VITE_TURNSTILE_SITE_KEY` name and `captcha_token` request field are present.
- Payload compatibility was checked statically: existing auth properties and CSRF/Sanctum/Axios behavior are retained; `captcha_token` is an additive property.
- Backend feature tests use a fake Siteverify service; live Cloudflare verification and browser challenge testing require real paired keys and an allowed hostname, so end-to-end success against Cloudflare is not confirmed by these tests.
