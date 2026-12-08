# Cloudflare Turnstile Backend Handover

## Configuration

- Backend: set `TURNSTILE_SECRET_KEY` in `backend/.env` for local development or in the deployment platform's secret store. Never commit the secret or expose it through a `VITE_` variable.
- Frontend: set the paired public `VITE_TURNSTILE_SITE_KEY` in the frontend build environment.
- Optional: set `TURNSTILE_EXPECTED_HOSTNAMES` to a comma-separated list of exact allowed hostnames. Keep it empty for local environments unless the Turnstile widget allows the local hostname.
- Clear Laravel's cached configuration after changing deployed environment variables.

## Protected endpoints

| Endpoint | Required action | Required request field |
| --- | --- | --- |
| `POST /api/v1/auth/login` | `login` | `captcha_token` |
| `POST /api/v1/auth/register` | `register` | `captcha_token` |
| `POST /api/v1/auth/forgot-password` | `forgot_password` | `captcha_token` |

The backend validates every token with Cloudflare Siteverify and rejects missing, invalid, reused, wrong-action, or (when configured) wrong-hostname tokens before continuing the authentication operation.

## Error contract

- `422`, code `CAPTCHA_FAILED`: missing/invalid token or action/hostname mismatch. The frontend should reset the widget and ask for a new challenge.
- `503`, code `CAPTCHA_UNAVAILABLE`: secret is not configured or Siteverify cannot be reached/returns an HTTP error. The frontend should allow retry without treating the request as authenticated.

Both responses include a generic `message`; Cloudflare error details and secrets are not returned to the client. Auth endpoints retain the existing `throttle:auth-attempt` middleware.

## Verification

Backend feature tests fake Siteverify and cover missing tokens on all three endpoints, successful verification with the expected action, failed or mismatched tokens, missing secret, and network failure. A real browser challenge still requires the paired Cloudflare widget keys and allowed hostname configuration.
