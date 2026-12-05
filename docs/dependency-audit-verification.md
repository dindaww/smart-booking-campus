# Dependency Security Remediation and Verification

## Scope and evidence

This record covers the dependency remediation on branch `feature/ai-security-part`, based at HEAD `3b20a6b`, and follow-up verification reported for 2 December 2026. The owner completed registry operations and manual smoke testing in the local terminal/application. The dependency audits, frontend build/lint, and smoke test results below are owner-reported; backend test runs are distinguished by PHP version and execution source. This document does not claim that zero dependency advisories prove complete application security.

## Initial audit findings

The initial Composer audit reported five advisories in production dependencies:

| Package at initial audit | Advisory |
|---|---|
| `symfony/http-kernel` 8.1.11 | CVE-2026-133743 |
| `symfony/mailer` 8.1.10 | CVE-2026-133751, CVE-2026-133755 |
| `symfony/routing` 8.1.11 | CVE-2026-133746, CVE-2026-133754 |

The initial frontend audit reported Critical GHSA-ghv9-86vm-4v8m on `cross-spawn` 7.0.6. It was a transitive development dependency of ESLint 10.15.0. The initial production-only `npm audit --omit=dev` reported zero vulnerabilities.

## Targeted remediation

Owner-reported lockfile updates:

| Package | Before | After |
|---|---:|---:|
| `symfony/http-foundation` | 8.1.11 | 8.1.12 |
| `symfony/http-kernel` | 8.1.11 | 8.1.12 |
| `symfony/mailer` | 8.1.10 | 8.1.12 |
| `symfony/routing` | 8.1.11 | 8.1.12 |
| `cross-spawn` | 7.0.6 | 7.1.2 |

HttpFoundation was included with HttpKernel because the HttpKernel security fix requires the corresponding patched HttpFoundation component. The HttpKernel lock entry also carries updated dependency/conflict constraints associated with the security release.

The targeted commands for the dry run and update were:

```sh
cd backend
composer update symfony/http-kernel:8.1.12 symfony/http-foundation:8.1.12 symfony/mailer:8.1.12 symfony/routing:8.1.12 --with-dependencies --minimal-changes --dry-run
composer update symfony/http-kernel:8.1.12 symfony/http-foundation:8.1.12 symfony/mailer:8.1.12 symfony/routing:8.1.12 --with-dependencies --minimal-changes
```

```sh
cd frontend
npm update cross-spawn --dry-run --ignore-scripts
npm audit fix --dry-run --ignore-scripts
npm update cross-spawn --ignore-scripts
```

Initial Codex dry runs were blocked by DNS resolution. The owner later verified registry connectivity and completed these commands in a local terminal. `npm audit fix --dry-run --ignore-scripts` was simulation only; the actual frontend remediation used the targeted `npm update cross-spawn --ignore-scripts` command. The tracked dependency changes were limited to `backend/composer.lock` and `frontend/package-lock.json`; no dependency manifests or application source code changed.

## Post-remediation audits

The owner previously reported the following results after the updates:

| Command | Reported result |
|---|---|
| `composer audit --locked` | 0 advisories |
| `composer audit --locked --no-dev` | 0 advisories |
| `npm audit` | 0 vulnerabilities |
| `npm audit --omit=dev` | 0 vulnerabilities |

These audits report known advisories for the resolved dependency metadata at that time. They do not assess application logic, configuration, deployment, unknown vulnerabilities, or every security risk.

### Final owner-executed recheck for STEP 08.8

The owner later reran the same four audit commands in the local macOS Terminal and reported:

| Command | Owner-reported result |
|---|---|
| `composer audit --locked` | No security vulnerability advisories found |
| `composer audit --locked --no-dev` | No security vulnerability advisories found |
| `npm audit` | 0 vulnerabilities |
| `npm audit --omit=dev` | 0 vulnerabilities |

The owner did not provide command exit codes. Earlier STEP 08.3–08.7 Codex attempts were separately blocked by local network/DNS access; those blocked attempts are not the result of this later owner-executed recheck. The owner also confirmed PHP 8.4.27, `APP_ENV=testing`, configured database `smart_campus_booking_test`, and actual `SELECT DATABASE()` equal to `smart_campus_booking_test`. These audit and database preflight results are owner-reported, not newly executed in STEP 08.8. Zero reported advisories do not establish complete application or deployment security.

## Platform compatibility

`backend/composer.json` declares PHP `^8.3`, while the locked Symfony 8.1.12 components require PHP `>=8.4.1`. Hosting and deployment environments installing from the current lockfile must satisfy the transitive PHP requirement and all required PHP extensions. Composer platform checks were reported as passing under PHP 8.4.27 and PHP 8.5.10. The PHP 8.4.27 check and test run used `/opt/homebrew/opt/php@8.4/bin/php`; PHP 8.5.10 was the CLI used in the separate earlier run.

## Automated regression checks

Codex ran the full backend suite with **31 tests and 218 assertions** under both PHP 8.4.27 and PHP 8.5.10, matching the recorded baseline. The PHP 8.4.27 execution used PHPUnit 12.5.45 and verified this effective PHPUnit configuration before testing: `APP_ENV=testing`, database connection `mysql`, database `smart_campus_booking_test`, `MAIL_MAILER=array`, and `QUEUE_CONNECTION=sync`.

During the separate Codex PHP 8.5.10 regression run, individual feature test results were:

| Test file | Tests | Assertions |
|---|---:|---:|
| `RoomRecommendationTest` | 13 | 62 |
| `SecurityAuthorizationTest` | 9 | 104 |
| `BookingEmailNotificationTest` | 3 | 13 |

Composer platform checks passed under both reported PHP versions. These automated tests used the isolated PHPUnit database and array mailer; they do not verify production SMTP delivery or production runtime behavior.

The owner also reported `npm run build` passed with Vite 8.3.8 and 117 modules transformed, and `npm run lint` passed.

## Owner-reported manual runtime smoke tests

The following were manually tested by the owner in the local application on 2 December 2026. Codex did not independently perform these browser, SMTP, or Mailtrap checks:

1. Backend and frontend restarted successfully.
2. Login, dashboard access, session persistence after refresh, logout, and login again succeeded.
3. An AI recommendation search for 3 December 2026, 10:00–12:00 Asia/Makassar, 20 attendees, with PC Workstation and Projector returned and displayed:
   - GN3-LAB-302: capacity 36, score 69%.
   - GN3-LAB-201: capacity 40, score 65%.
4. Effective local SMTP configuration remained Mailtrap Sandbox on port 2525, with database queue.
5. A direct SMTP message, **“Smart Campus - Post Update SMTP Test,”** was received.
6. An isolated Mailable was dispatched to queue `smoke-post-update`, job ID 7. Initial pending/failed counts were 0/0; after dispatch, smoke jobs were 1, pending jobs were 1, and failed jobs were 0. Final smoke jobs, pending jobs, and failed jobs were all zero. A Mailtrap screenshot was reported to confirm receipt of **“Smart Campus - Post Update Queue Test.”** No booking was created. Worker `DONE` output was not supplied and is not claimed here.

The isolated Mailable smoke test checks a basic SMTP/queue path. It does not replace full booking notification integration testing.

## Remaining limitations

- Production SMTP delivery remains unverified.
- Continuous worker operation and automatic retry/backoff remain unverified.
- The isolated queued Mailable test does not replace complete booking notification integration testing.
- Existing open BE/FE findings remain open; see `docs/security/TEMUAN_SECURITY_AI.md`.
- No deployment has occurred.
- No claim is made that clean dependency audits establish complete application security.
- See [final testing verification](final-testing-verification.md) for post-merge authenticated CSRF/logout results, final audit attribution, open findings, and release gates.
