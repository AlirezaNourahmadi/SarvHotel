# Versioned API layout

Each application owns its HTTP contract. For example, bookings uses this layout.

```text
bookings/
├── models.py
├── operations.py
└── api/
    ├── __init__.py
    └── v1/
        ├── __init__.py
        ├── permissions.py
        ├── serializers.py
        ├── urls.py
        └── views.py
```

The same version directory holds the serializers, request handlers and URL declarations for accounts, bookings, Home, payments, procurement, reviews, rooms, services and staff. Additional modules live beside the views that use them. Home/api/v1/metrics.py implements dashboard calculations. accounts/api/v1/permissions.py holds the shared manager permission. bookings/api/v1/permissions.py defines front-desk access.

HotelMain/urls.py mounts /api/v1/. HotelMain/api/v1/urls.py combines the application router registrations and explicit routes, with a single DRF API root, Swagger UI and OpenAPI schema. The payment app owns the simulated-payment action under the booking URL. Models, migrations and transactional rules remain shared across HTTP versions. Cross-application tests live in HotelMain/api/v1/tests.py.

## Adding a version

1. Place an incompatible replacement in the owning application's api/v2 package, including __init__.py, serializers.py, views.py and urls.py. Reuse shared business services. Give the replacement its own request and response tests.
2. Compose v2 routes under HotelMain/api/v2/urls.py. Mount /api/v2/ using a distinct URL namespace, and generate a schema scoped to that version. Apply the same convention to v3 when introduced.
3. Keep v1 consumers on the existing routes while migrating. Compare the v1 schema, check reverse names, run PostgreSQL tests and run the browser journeys against each supported version before changing the frontend proxy.
4. Record deprecation dates and affected clients before retiring an older version.

The implemented public contract is v1. The source move preserved the generated schema byte for byte.
