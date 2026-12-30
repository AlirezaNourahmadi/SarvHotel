# Sarv House guest experience

The legacy /rooms/ template exposed dates, adults, children, type, price, amenities and sorting. Its Django view only applied a subset of the fields and used category identifiers that differed from the current model. The previous Next.js form sent only dates. The v1 list endpoint responded through both the Next.js proxy and Django. The three stored demo rows all used /bedroom.jpg with no gallery or amenities. The API package move retained working route resolution.

## Using the new guest flow

Open http://127.0.0.1:13000, choose arrival and departure, set the number of adults and children, and search. Filters accept multiple room categories and require all chosen amenities. Filters use the base nightly rate in toman. Enter each child’s age before confirming. Children under six stay free and ages 6–17 add 10% per night per child, rounded down to whole toman. Search results show a capacity and nightly rate. Open a room to review its details, adjust guests and check the full price. Sign in or register and confirm the stay. The account area includes simulated payment, cancellation, refunds and service requests. The site defaults to Persian, supports English and honors reduced motion. Persian summaries use the Persian calendar through Intl. A Persian month picker is available alongside native date entry. Native dates and API dates use ISO dates.

## Implementation and verification

- The room view validates query parameters and uses ORM filters for status, occupancy, date overlaps, multiple categories, amenities, rate bounds and sort order. Example query: /api/v1/rooms/?adults=2&children=1&room_type=junior_suite&price_min=6000000&price_max=8000000
- The booking transaction rechecks availability, capacity and the optional expected rate after acquiring the room lock. Migration 0007 adds adult and child counts with fallback values of one adult and zero children for historical records. The simulator still uses the stored quote.
- Room gallery URLs use the v1 photo endpoint. Demo photographs are local, licensed illustrations. See frontend/public/credits.txt for the originals. Run migrations and seed_hotel_demo to populate the demo. Uploaded room photos take priority.
- Guest UI changes are in frontend/app/explore.jsx, hotel.jsx and styles.css. Vazirmatn provides local Persian type, lucide-react provides icons, and CSS handles animations. The component uses native dialog focus handling and Escape dismissal.
- Run manage.py test on PostgreSQL, then run the frontend Playwright suite with the demo environment described in local-compose.md. Search tests expect the three seeded demo rooms. The mobile journey preserves dates through registration, confirms a stay, simulates payment and cancels. Tests use fictional accounts and dates.
