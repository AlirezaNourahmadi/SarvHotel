# Sarv House • Engineering phase reports

Work took place on hotel-rebuild-tested. The pre-rebuild reference is eaaecf8. The earlier baseline report and original entity diagram are in docs/baseline. This report follows the numbered engineering roadmap and identifies verification gaps separately within each phase.

## Phase 1 — Architecture, domain and responsibilities

Django continues to own the data. The Next.js site uses a same-origin API proxy. The original guest account remains the identity. Employment records can link explicitly to an account, and the supplier link scopes purchasing. The manager flag authorizes management actions. Reception and supervisors use explicit groups. Task ownership and review are enforced on individual records. This preserves existing identities and keeps the separate manager workspace available alongside Django admin.

The current schema is editable in docs/schema.dot and rendered in docs/schema.svg. The diagram covers application entities and their links to Django identities. The workflow matrix in docs/workflows.md records entry points, responsibilities and data boundaries. Existing employment records require deliberate matching to accounts. The migration leaves this link nullable to avoid assigning access by an email match.

## Phase 2 — Configuration and data integrity

The direct Python requirements include Django 5.2.20, Pillow 13.0.0, Psycopg 3, DRF, SimpleJWT, drf-spectacular and Celery. Psycopg supports PostgreSQL-specific tests. SQLite remains a lightweight fallback for isolated checks. Django environment configuration replaces embedded credentials. Existing quotes are nullable because historical nightly rates cannot be reconstructed reliably. A PostgreSQL migration uses btree_gist and a conditional exclusion constraint to protect direct writes. Further migrations protect legacy payments and stays from cascading deletion.

The original desktop virtual environment developed duplicate migration modules with numbered filenames. A fresh runtime was built from requirements and the Compose environment provides an independent test path. Avoid generating merge migrations for dependencies. Restored historical data needs reconciliation if it contains invalid dates or overlapping reservations.

## Phase 3 — Authentication and APIs

DRF routers serve versioned guest, manager, front-desk, service, task and procurement operations. SimpleJWT handles access, rotated refresh tokens and blacklisting. Login and reset requests have rate limits. Password reset uses single-use expiring links and a local memory email backend. Deployment settings use SMTP. The browser keeps tokens in memory. Access changes are read from the database, and changes to operational roles have history records.

The contract lives in docs/openapi.yaml. The route index is in docs/api-reference.md. The CI job regenerates the contract and compares it with the version in Git. Tests exercise password reset reuse, expired access, revoked refresh, role changes and ownership. Real email delivery, multi-instance rate limiting and all production-origin settings still require a configured environment.

## Phase 4 — Reservation, simulated payment and purchases

The first run applied the procurement migration to an isolated PostgreSQL instance. The dedicated supplier test and then all seven original tests passed. The supplier sees assigned purchase orders. A manager issues the order and confirms receipt after supplier acceptance and delivery.

Guest bookings use a locked room row, half-open dates, immediate confirmation and an immutable total in toman. Arrival is 14:00 in Tehran. Online cancellation closes 24 hours before arrival. Cancellation keeps financial records and reverses the local simulated purchase once. The tests cover direct and concurrent conflicts, adjacent stays, UUID retries, a changed nightly price, foreign access and refund history. A late cancellation requires staff handling outside the online flow. No real money is involved.

## Phase 5 — Staff and operational workflows

The staff app records task descriptions, deadlines, assignees, reviewers, evidence notes and decision history. A supervisor can return incomplete work with a reason. The assignee resubmits and a separate reviewer decides. The manager can reassign tasks. Reminder and overdue records use unique keys per recipient and deadline. Celery runs the checks periodically. The staff seed includes job descriptions, sample tasks and role-specific accounts.

The stay API tracks arrival and departure. Guests request services and post reviews after completed stays. Managers assign services. The task tests cover self-approval denial, correction, resubmission, approval and duplicate notices. Evidence is bounded text. A protected attachment store and a complete staff offboarding workflow would require more work.

## Phase 6 — Branding and localization

The Sarv House name and green and ivory palette are described in docs/brand.md. Persian defaults to RTL. English switches to LTR. The sample inventory uses one licensed bedroom illustration and an architectural courtyard photograph with credits. The source notes and fictional reference rates are in docs/references.md. A 390-pixel viewport check exercises both directions. Some operational codes, free-text content and server validation messages still appear in one language. The booking forms use native ISO date controls.

## Phase 7 — Guest application

The standalone Next.js build covers registration, sign-in, availability search, room selection, reservations, simulated payment, cancellation, service requests and reviews. The legacy templates were consolidated under templates with existing loader names. The proxy preserves trailing slashes after a browser test uncovered a redirect loop. Playwright covers registration through cancellation. Search fields and booking fields have distinct accessible labels.

## Phase 8 — Manager and supplier operations

The dashboard uses 1, 7 and 30-day windows. It shows arrivals, departures, overdue work, approval activity, booked ADR, booked RevPAR and occupancy. The test fixture checks room-night allocation and empty inventory. The manager can change roles, add and edit rooms, upload photos, assign tasks and issue purchase orders. The supplier browser test goes through acceptance and delivery, followed by manager receipt. The booking and finance metrics describe recorded and quoted amounts. A complete historical out-of-service calendar, all KPI drill-downs and full Django admin feature parity remain open.

## Phase 9 — Performance and jobs

The benchmark ran on an Apple M1 with 8 GiB RAM and local PostgreSQL 14.15. A dedicated database had 100 rooms, 1,000 guests and 5,000 initial stays. Ten concurrent in-process clients ran five minutes after a catalog warm-up. The mix produced 136,206 room reads with p95 28.13 ms and 15,130 booking writes with p95 52.29 ms. The harness counted zero unexpected response codes. Aggregate throughput was approximately 504 requests per second. It excludes HTTP transport, real JWT processing and page rendering. These observations preceded later feature additions and do not establish production capacity.

Docker reported 33.62 MiB web, 53.53 MiB API, 93.86 MiB PostgreSQL, 97.83 MiB RabbitMQ and 132.1 MiB worker. The single combined observation was 410.94 MiB. Peak memory and CPU under sustained HTTP traffic are unmeasured. Redis was deferred because this benchmark gave no evidence of a shared-cache requirement. Celery with RabbitMQ provides the optional job profile. The worker answered a ping and executed a dispatched reminder scan. Broker outage recovery and dead-letter processing remain unverified.

## Phase 10 — Local operation and security

The local stack uses a private PostgreSQL network, persistent data and media volumes, a standalone Next.js image, a non-root API container and optional worker and broker services. The release rehearsal builds and tests locally within CI. No external destination is configured. The security notes cover threats, rollback, incident actions, retention proposals and recovery. The npm production scan returned zero findings. The Python audit identified one open Pillow advisory, CVE-2026-137940, with no fixed version listed. The app does not call ImageMath. Keep the finding visible for remediation.

## Phase 11 — Integrated verification

The first recovery exercise restored a PostgreSQL custom-format dump to an isolated database. Counts were three demo rooms, two work tasks and one supplier. The original smoke tests, subsequent expanded suites and final supported journeys are summarized in the verification section below. Hosted workflow execution, complete production hardening, full localization and media recovery remain release work. The release condition for main is still open.

## API versioning and follow-up checks

The project now puts API code under each app's api/v1 package. The nine apps have separate serializers, views and route declarations. Permissions and metric calculations live under the owning version. HotelMain/api/v1/urls.py composes the routes. The versioning guide explains the extension path for v2 and v3. A regression test resolves representative routes for all nine applications, checks the owning Python modules and verifies named route reversal. The generated OpenAPI document matched the before-move snapshot byte for byte.

The follow-up work restricts the legacy staff dashboard to assigned services for ordinary staff. The browser now shows actions according to task ownership, exposes history, supports reassignment and separates a supervisor's review from a worker's submission. A manager can open dashboard details for arrivals, departures, sold nights, overdue tasks and approvals. The detail lists return up to 100 records. Further work includes calendar-based monthly reporting, richer per-record navigation and automatic refresh across concurrent browser sessions.

The local rebuild used a fresh virtual environment after duplicate files appeared in the existing Django installation. The existing environment remains on disk. A clean installation from requirements.txt and the container runtime provide independently verified paths. The original environment may still raise conflicting migration errors.

## Verification after the version move

All 24 tests passed against an isolated local PostgreSQL database and all 24 passed again in the Compose API container. Django reported zero pending migrations. Ruff import and undefined-name checks passed across the versioned API modules. The generated schema covers 61 HTTP operations across 44 paths. Swagger UI responded with HTTP 200.

All four Chrome journeys passed in 15.7 seconds on the rebuilt stack. They covered guest registration through cancellation and simulated payment, manager and supplier purchasing, the mobile Persian-to-English layout switch, and supervisor assignment through worker submission, rejection, resubmission and approval. The API, web, PostgreSQL, broker and worker containers were running during the final verification. The local site is available at http://127.0.0.1:13000 and Swagger at http://127.0.0.1:18080/api/v1/docs/.
