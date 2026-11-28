# CortexOps EJS frontend

Run the application from the repository root with its usual database and environment configuration. `npm start` serves the public pages, authentication pages, and customer, provider, and administrator portals. The frontend uses the dependencies installed at the repository root.

- `liveRoutes.js` registers public and authentication pages. `portalRoutes.js` checks the current role and loads the authenticated workspace.
- `resources.js` resolves customer resource names, relationships and catalog paths. `financePages.js` loads invoices, payments, rates and earnings.
- `livePages.js` defines the catalog and supported form fields.
- `views/live/` contains the EJS workspace shell and domain-specific views. Changes use the same authenticated APIs as Swagger.
- `public/` contains the styles and browser JavaScript served under `/assets`.

Run `npm run test:frontend` from the repository root for the frontend contract and rendering checks.
