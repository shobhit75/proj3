# Mandatory assessment evidence matrix

This document tracks implementation status, not marks. The handbook requires 15 assessments and 1,500 points total.

| # | Assessment objective | Current state |
|---:|---|---|
| 01 | Manufacturing frontend | Partial: Next.js workspaces for overview, suppliers, purchasing, inventory, BOM/work orders, quality/traceability, dispatch, MRP and AI insights. End-to-end browser acceptance and accessibility evidence remain. |
| 02 | Manufacturing backend APIs | Partial: private domain API plus Express auth/RBAC gateway for suppliers, items, warehouses, purchase orders, receipts, inventory, BOM, work orders, reservations, quality, traceability, ledger and dispatch. |
| 03 | Supply chain database | Partial: tenant-scoped PostgreSQL tables, constraints and indexes; migration discipline and integration tests remain. |
| 04 | Industrial authorization | Partial: route roles; plant/department boundaries, approval limits and supplier portal scoping remain. |
| 05 | Python MRP and planning | Foundation: deterministic BOM explosion, net shortages, reorder gap and lead-time suggestions; forecast/capacity planning remain. |
| 06 | FastAPI operations analytics | Partial: supplier on-time, production yield, order fill rate and downtime from submitted snapshots; database-fed reporting and benchmark remain. |
| 07 | Production workflow engine | Partial: interactive BOM/work-order creation, reserve/release/complete actions, output batch, batch inspection/traceability and dispatch validation. Concurrent database tests and more complex multi-line/partial workflows remain. |
| 08 | Supply chain integrations | Not complete: supplier/shipping sandbox, QR/barcode scanning, CSV/EDI validation remain. |
| 09 | Docker manufacturing stack | Partial: Compose and Dockerfiles for web/API/planning; Redis and durable workers remain. Shared API is separately containerized. |
| 10 | Git domain governance | Not complete: protected branches, domain ownership, reviewed ledger changes, migration sequencing and release tags remain. |
| 11 | Manufacturing CI/CD | Partial: GitHub Actions for API test/build, FastAPI pytest, and frontend build; security scans, container publication and approval deploy remain. |
| 12 | Inventory and production testing | Partial: allocation and MRP unit tests; concurrent DB reservation, unit conversion, duplicate receipt, batch traceability and hold regression tests remain. |
| 13 | Manufacturing API documentation | Partial: FastAPI OpenAPI plus starter Postman collection; complete per-endpoint examples remain. |
| 14 | Manufacturing deployment | Not complete: SupplySphere not deployed. Shared DB remains private and requires explicit cost approval before provisioning. |
| 15 | Manufacturing incident simulation | Not complete: scripted fault injection, incident runbooks and evidence capture remain. |

Each assessment is scored on functional correctness (30), architecture (25), maintainability (15), tests/error handling (15), and documentation/demo (15). No score is claimed without corresponding evidence.
