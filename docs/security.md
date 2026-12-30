# Trust boundaries and recovery

Guests own their booking data. Reception has hotel-wide access to arrival and departure records. Staff must see only assigned work and suppliers only assigned orders. The guest account table plus supervisor/reception groups define operational access. Cookie-based Django screens retain Django CSRF middleware. The API accepts signed bearer tokens, with an issuer, audience, rotating refresh tokens, a blacklist and password-change invalidation. The browser holds the access token in memory. The Next.js session endpoint rotates an HttpOnly, SameSite=Strict cookie scoped to /session and keyed by a random tab identifier. Serve the site over HTTPS. Django password reset links expire after 30 minutes. Use a configured private mail backend for real delivery; local development uses in-memory mail.

The database is authoritative for dates, state transitions and duplicates. PostgreSQL rejects overlapping non-cancelled stays even for a writer bypassing the application. External orders, task transitions and simulation callbacks are scoped or locked server-side. Task evidence is bounded plain text. Review history records the actor and time. The demo has no bank endpoint and stores no card credentials.

Use a protected production configuration with HTTPS, scoped service identities, approved hosts, secure cookies, a secret manager, rotation, monitored database backups and private media storage. Review legacy history, fixtures and tracked cookies before remote publication. On an incident, restrict access to the affected service, preserve sanitized audit evidence, invalidate affected sessions and keys, restore to a separate database and rerun the integration checks. Roll back application images only after checking schema compatibility. Production secrets, external email delivery, incident ownership and recovery objectives require verification in the deployment environment.

## Prioritized controls and residual risks

| Risk | Control and verification | Remaining exposure |
|---|---|---|
| Other users' reservations and supplier orders | Ownership filters, explicit role checks and PostgreSQL API tests | Recheck every new endpoint and legacy template route. |
| Overselling | Room lock plus PostgreSQL exclusion constraint, overlapping direct-write and parallel-client tests | Reconcile conflicting historical bookings before applying the constraint to an existing database. |
| Duplicate payment or refund | Immutable quote, one simulation record, unique request UUID and transactional cancellation | Test-only gateway. No independent bank settlement exists. |
| Stolen refresh tokens | Rotation, blacklist, expiry and password-change invalidation, with tests | Browser XSS can affect active sessions. Third-party scripts and uploads require review. |
| Incorrect staff verification | Independent reviewer, server-side transitions and actor history | Reviewer changes and exceptional staffing situations require operational oversight. |
| Credential exposure | Excluded fixtures, media, cookies and environment files from the backend image; keep seed passwords private | Existing repository history requires a dedicated publication review. |

## Local dependency scan result
The npm production audit reported zero advisories for the tested frontend lockfile. pip-audit reported CVE-2026-137940 for Pillow 13.0.0 and returned no fixed version at scan time. The advisory concerns the ImageMath module. The project does not use ImageMath; the manager upload path accepts bounded raster images and re-encodes them to JPEG. Recheck the upstream advisory and update the pin when a fixed release exists. The CI dependency review deliberately surfaces outstanding findings.
