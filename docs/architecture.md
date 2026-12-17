# Architecture and data ownership

| Service | Responsibility | Authoritative data |
|---|---|---|
| Next.js web | Role-oriented responsive UI | None |
| Express API | JWT sessions, RBAC, request IDs, integrations | Server-side user/role configuration |
| Private Secrets API | Tenant auth, PostgreSQL transactions, inventory ledger, supplier/production/quality/dispatch records | All operational records |
| FastAPI planning | MRP, reorder calculations, submitted-snapshot analytics | No transactional data |
| AI Combined | Optional model routing | No operational source of truth |

Browser requests go to Express. Express validates the session and role, then forwards permitted domain calls to the shared service using the project app key. The app key, admin token, internal token, encryption key and database URL must never be bundled into the browser.

## Stock invariant

Available = on-hand − reserved. Reservation locks eligible lots in deterministic order, checks all bill-of-material components and writes reservations in a single transaction. A shortage must roll back the entire reservation. Receipt, material issue, production output and dispatch ledger movements are inserted in the same transaction as their balance updates. Idempotency keys make retry behavior safe for receipts and dispatches.

## Batch genealogy

Goods receipt creates a supplier-linked raw-material batch. Work-order completion creates a finished batch and records the raw-material batches consumed. Quality inspections update batch status. Dispatch requires a released batch and sufficient unreserved finished goods.

## Planning boundary

FastAPI receives demand, BOM, stock, inbound quantity, reorder point and lead time snapshots. It returns gross requirements, shortages and suggested procurement quantities with explicit assumptions. It never reserves stock or mutates the system of record.

## Operational safeguards

Health and readiness are separate. Express has timeouts when calling shared/AI/planning services, request IDs and rate limits. Error responses do not include credentials. The system must only use synthetic demonstration records until reviewed for a real operational deployment.
