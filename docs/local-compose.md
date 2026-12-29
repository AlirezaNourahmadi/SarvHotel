# Local development
Generate a signing key and database password once per local environment. Keep them in a private environment file outside version control. The database volume retains the password chosen at first startup.

    export DJANGO_SECRET_KEY="$(openssl rand -hex 48)"
    export HOTEL_DB_PASSWORD="$(openssl rand -hex 32)"
    docker compose up --build -d
    docker compose exec api python manage.py test
    docker compose logs api web

Open http://localhost:13000 for the Next.js application and http://localhost:18080/api/v1/docs/ for Swagger. Ports bind to loopback. The database accepts connections on the internal network. Stop containers with docker compose down. The named database volume persists until explicitly removed. The Django development server and the local database identity are for local testing.

## Fictional demo
Run docker compose exec api python manage.py seed_hotel_demo locally. The first run prints new demo passwords. Keep that output private. A repeat preserves existing accounts, rooms, orders and role assignments. Use the manager and supplier accounts in separate browser sessions to exercise order acceptance, delivery and receipt. The cleaner submits completion evidence. The supervisor can approve or return the task for correction.

## Operational choices
The local stack uses database row locks for competing reservations, order transitions and task review. Guest JWTs live in page memory. A reload requires signing in again. Production release preparation requires TLS termination, a production application server, scoped database credentials, backups and private media storage. Run the CI workflow, review the generated schema and database migration plan, rehearse a restore, then build immutable images for an authorized target. Deployment remains unconfigured.
