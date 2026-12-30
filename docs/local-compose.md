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

## Verification and release

Run the browser checks from frontend with npm ci, npx playwright install chromium and npx playwright test. PLAYWRIGHT_CHANNEL=chrome selects installed Chrome. Set SARV_MANAGER_PASSWORD and SARV_SUPPLIER_PASSWORD to the locally generated demo credentials to include the operational browser journey. CI creates disposable credentials.

For a local restore rehearsal, use docker compose exec -T db pg_dump -U hotel -Fc hotel and write the output to a private dump. Create a separate empty database with createdb, then stream the dump to pg_restore --exit-on-error in that database. Compare row counts, foreign keys and sample journeys there before relying on recovery. Local backups contain account data. Protect them as credentials. For the demo, use daily encrypted backups with seven daily and four weekly copies as a proposed starting policy. Recovery objectives and owners remain deployment decisions.

For notifications run python manage.py task_reminders --lead-minutes 60 --grace-minutes 15. A repeated run uses the unique task, recipient, notice kind and deadline to avoid duplicates. Application actions are synchronous; reminder evaluation is a bounded batch. Redis and RabbitMQ are optional infrastructure candidates for a future workload measurement.

## Repeatable performance exercise
Create an empty PostgreSQL database named hotel_benchmark isolated from application data. Point PGDATABASE at that name, apply migrations, then run python manage.py shell < scripts/benchmark.py. The command refuses populated room inventories. It generates 100 rooms, 1,000 guest accounts and 5,000 initial stays, warms the room catalog, then runs ten concurrent Django test clients for five minutes. Requests alternate nine room-detail reads with one booking write per client. Record CPU, memory, dependency versions and the JSON summary. This particular harness bypasses authentication timing, network transport and the browser. The independent database concurrency tests cover competing clients targeting the same room and dates.

## Background reminders
Use docker compose --profile jobs up -d --build to run the optional RabbitMQ broker and a single Celery worker with the scheduler for local development. Use the documented hex secret generator so the broker URL is URL-safe. Every five minutes the scheduler requests due-notice evaluation. The worker uses one process, prefetch one, late acknowledgement, bounded retries for database connection failures and a 60-second hard limit. Notices survive in PostgreSQL. The next periodic scan also recovers missed evaluations. Keep exactly one scheduler in a replicated environment. Brokers and workers do not publish host ports. Production requires separate broker credentials and scheduler lifecycle management.

The separate release-rehearsal workflow builds current images and tests startup on manual dispatch. The release manager verifies the tagged commit, dependency advisories, migration rehearsal, test results and backup before publishing images to a named registry or changing a deployment. Record the prior image and schema revision and rehearse a compatible rollback. Use HotelMain.production_settings with a real SMTP configuration and an explicitly configured TLS ingress in a production deployment.

Room photos persist in the hotel-media volume. Back up that volume alongside the database. Managers may upload JPEG, PNG and WebP files up to 5 MiB and 12 megapixels. The server re-encodes them and serves room images by database identifier. Staff evidence remains private text in task history.
