# Operational workflows

| Actor | Entry point under /api/v1/ | Record boundary and action |
|---|---|---|
| Visitor | rooms, register, token | Browse public inventory and create a guest account. Room catalog flags represent operational availability. Final reservation checks the dates under lock. |
| Guest | bookings, simulated-payment, cancel | Own bookings only. A stay uses hotel-local dates and a half-open date interval. Confirmation stores total price in toman. Old stays with an unknown quote cannot enter the simulator. Cancellation closes the reservation and reverses the simulated transaction atomically. |
| Guest | stay-services, reviews | Request a service against an open personal booking. Review a room after checkout. |
| Reception | reception, arrive, depart | Explicit receptionist group or manager. Arrival must be inside the stay. Checkout requires arrival. |
| Assigned worker | tasks, decision, notices | Submit a completion claim and bounded text evidence. Current assignee sees their own tasks. Due notices belong to the recipient. |
| Supervisor | tasks, decision | Assign direct work with self as reviewer. Approve, return with a reason or reassign a task in scope. All decisions record actor and time. |
| Manager | management/dashboard, management/accounts, management/rooms | Manage inventory, role assignments and operational work. Reassign open work before removing staff access. |
| Supplier | purchase-orders, advance | See own orders. Accept, then mark delivered. Only a manager may confirm receipt. |

## Metrics
For 1, 7 or 30 days, arrival/departure counts and occupancy look forward from the Tehran local date. Task approvals look backward over the selected number of days. Overdue work is a current snapshot. Booked ADR and RevPAR allocate the original quote across stay nights. Cancelled and currently out-of-service rooms are excluded. Missing prices or a zero denominator produce an unavailable metric. These are booked amounts before taxes and exclude procurement, legacy payments and simulated cash movements. Historical changes in room availability require an inventory calendar for precise historical reporting.

## Reservation example
POST /api/v1/bookings/ with a bearer access token and JSON containing room, check_in and check_out. Use ISO dates. A 201 response includes the booking identifier and stored quote. A 400 indicates validation or a conflicting stay. Another guest cannot list or cancel the booking. To exercise payments, POST to bookings/{id}/simulated-payment/ with a fresh UUID request_id and outcome pending, failed or paid. A repeated identical request returns the current simulated payment state. Cancel before the 24-hour cutoff to record a simulated refund.

## Maintain the API
HotelMain/api/v1/urls.py combines the routers declared in each app’s api/v1/urls.py. Booking rules live in bookings/operations.py and the PostgreSQL exclusion constraint in migration 0005. payments/simulation.py owns state changes and callback deduplication. staff/api/v1/views.py owns task scope and review, procurement/api/v1/views.py owns supplier visibility and order transitions, bookings/api/v1/views.py covers the front desk and services/api/v1/views.py handles guest requests. Run manage.py test on PostgreSQL, regenerate docs/openapi.yaml with manage.py spectacular --validate --file docs/openapi.yaml and rebuild the frontend. Swagger is available at /api/v1/docs/. Migrations that add exclusion constraints must be rehearsed against a restored copy: conflicting dates require explicit reconciliation before migration.
