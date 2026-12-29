# Phase 0 · Existing hotel application

The baseline is commit eaaecf8 on the new local branch hotel-rebuild-tested. Both main and hotel-api-rebuild pointed to that commit at inspection. The modified Finder metadata, untracked IDE directory and untracked draft API were already present. Git also reports an invalid local reference named main 2.

## Runtime and tests

The existing virtual environment uses Python 3.12 and Django 5.2.1. The dependency list pins Django 5.1.6 and contains 177 file URLs. The default Django check stops while loading the PostgreSQL driver. Running the same code against an isolated in-memory SQLite database passes Django's system check and reports no pending model changes. The original runner discovers zero tests. The existing SQLite file passes SQLite quick_check and contains 29 applied migration records. These checks cover different database instances. Docker Compose v2.40.2 is installed. Its daemon was unavailable at inspection.

## Existing workflows and data

| Area | Observed behavior | Rebuild implication |
|---|---|---|
| Guest access | Registration and session login exist. Booking list, detail, payment and cancellation use the signed-in guest. | Carry ownership checks into each API. |
| Rooms | Rooms have images and many-to-many amenities. Price help text specifies toman. Availability is a Boolean. | Date-specific availability needs a reservation query and a concurrency rule. |
| Reservations | Constructing BookingForm raised ValueError. Its lowercase meta declaration left the form without a model. Booking creation uses a transaction with no competing-reservation check. | Repair the form and test overlapping requests on PostgreSQL. |
| Payments | A single payment belongs to a booking. The view records the nightly price. Cancelling deletes the booking and cascades to its payment. | Preserve financial history and agree the refund rules before implementing settlement simulation. |
| Management | The accounts app offers room, service and staff editing and a global booking list. Its manager views check login only. Other apps use separate role decorators. | Enforce the same role and record boundary at every entry point. |
| Staff | Staff employment records have four role choices and no login-account relation. Service assignments point to a guest account. | Map staff to accounts explicitly. An email match alone cannot establish identity. |
| Services | A later stub replaces the implemented update handler. The routed URL passes a primary key the stub cannot accept. | Restore the implemented update and cover normal routing. |
| Reviews | The model stores a guest, room, rating and comment. The project URL configuration has no reviews entry. | Determine the intended submission and eligibility workflow. |
| Rendering | 48 HTML files exist. Booking, review and service display methods refer to a missing room number. Untitled rooms can return None as their label. | Preserve template lookup and links while consolidating. |
| Repository data | Cookies and fixture files are tracked. | Review their suitability for remote publication before the release gate. |

## Initial repair results

The branch adds isolated test settings, binds BookingForm to Booking, rejects departure on or before arrival, restores the service update handler, and repairs model display labels. Two booking form tests pass. Migrations apply to a fresh in-memory SQLite database. Existing installed dependencies handled these checks. Production database compatibility, reservation races, financial history, browser journeys and end-to-end startup still need verification.
