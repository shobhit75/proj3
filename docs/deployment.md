# Deployment runbook

## Shared persistence dependency

SupplySphere uses the private shared service in shobhit75/secrets. Its deployment blueprint provisions an HTTPS API and managed PostgreSQL. The database is configured with an empty public IP allow-list and the API reads an internal database connection string.

The shared repo documents a baseline estimate of about USD 13.30/month for the smallest always-on API and database resources, before taxes and usage. Do not apply this infrastructure until the Render estimate is reviewed and explicitly accepted. This project does not create a second database, and the free PostgreSQL tier is not treated as durable production storage.

After the shared API is live:
1. Register a SupplySphere application via its admin endpoint.
2. Save the generated app key in the Express service environment only.
3. Configure encrypted provider credentials for that app if using AI Combined.
4. Configure SECRETS_API_URL and SUPPLYSPHERE_APP_KEY on Express.
5. Configure JWT_SECRET (32+ random characters), CORS_ORIGIN, and SUPPLYSPHERE_USERS_JSON.
6. Deploy the FastAPI planning service and web console; set NEXT_PUBLIC_API_BASE_URL to the Express HTTPS URL.

## Express service

Runtime Node 22. Build: npm install && npm run build. Start: npm start. Health: /healthz. Readiness: /health/ready.

## Planning service

Runtime Python 3.12. Build: pip install -r requirements.txt. Start: uvicorn app.main:app --host 0.0.0.0 --port $PORT. Health: /healthz.

## Web console

Runtime Node 22. Build: npm install && npm run build. Start: npm start. Set NEXT_PUBLIC_API_BASE_URL at build time.

Never put DATABASE_URL or the shared app key into the frontend. Do not create a publicly accessible PostgreSQL service.
