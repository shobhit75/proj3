# SupplySphere — Supply Chain & Manufacturing Operations

SupplySphere is Project 15 in the Orion LMS project suite. It covers supplier management, purchasing, goods receipt, warehouse inventory, BOMs, production work orders, material reservation, batch genealogy, quality inspection and dispatch.

## Architecture

- web/: Next.js App Router + TypeScript operations console.
- api/: Express REST API, JWT sessions, role checks and server-side integration gateway.
- services/planning/: FastAPI MRP and operations analytics service.
- Shared persistence: private shobhit75/secrets service. The SupplySphere-specific API uses tenant-scoped PostgreSQL tables and transactional stock operations. The browser never receives the project app key.
- Central AI: optional ai_combined gateway. The Express API proxies AI requests server-side when configured.

The PostgreSQL database remains private to the shared service. SupplySphere does not create a separate database or expose a database port.

## Local development

1. Clone shobhit75/secrets, use the merged main branch, and follow its README.
2. Copy .env.example to .env. The local planning key must match in the Express and FastAPI containers. Set SECRETS_API_URL, SUPPLYSPHERE_APP_KEY, PLANNING_SERVICE_KEY and a random JWT_SECRET of at least 32 characters.
3. Configure SUPPLYSPHERE_USERS_JSON with a JSON array of user records containing email, name, role and bcrypt passwordHash values.
4. Generate a password hash from api/ with npm run hash-password.
5. Start the Express API on port 4000, the planning service on port 8100, and the Next.js frontend on port 3000.

Set NEXT_PUBLIC_API_BASE_URL=http://localhost:4000 for the web client.

## Core invariants

1. Available stock = on-hand quantity − reserved quantity.
2. Work-order reservation is all-or-nothing. The shared database locks stock rows before checking and updating available quantities.
3. Receipt and dispatch actions require idempotency keys; replaying a completed request does not apply the inventory movement twice.
4. Stock balance changes and ledger entries occur in the same database transaction.
5. Production output is a new batch linked to the raw-material batches consumed by its work order.
6. Pending, held or rejected batches cannot be dispatched.
7. App keys and AI credentials remain server-side. Admin and internal tokens must never be sent to a browser.

## Tests and checks

Run npm test from api/, pytest -q from services/planning/, and npm run build from web/. GitHub Actions runs the same checks.

## Deployment

The Next.js frontend is deployed separately on Vercel from the `web/` root. Until the backend URL is configured, it deliberately displays a frontend-preview state and does not send browser requests to localhost. Configure `NEXT_PUBLIC_API_BASE_URL` only after the Express gateway is available. The shared private service in `secrets` remains the system of record for operational domain data.

See docs/deployment.md. The web and API services can be demonstrated separately, but deployment depends on the private shared service being live. The shared service blueprint provisions a private PostgreSQL database; do not deploy it until its monthly cost is explicitly accepted. Never put a database URL in a public service or frontend environment variable.

## Assessment status

This repository is a staged implementation, not a completed 15-assessment submission. See docs/assessments.md for the evidence matrix and gaps. Mocks and optional integrations are identified rather than counted as completed production work.
