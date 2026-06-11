# Premium Insurance CRM

Professional Insurance Premium Management CRM for LIC and Star Health agents.

## Features

- Modern navy-blue dashboard with soft glow accents
- Local browser storage for client persistence
- Real-time dashboard metrics
- Add, edit, delete clients
- Instant search across client name, phone, and policy number
- Status calculation: Active / Due Soon / Overdue
- Mark Paid updates last paid date and next due date automatically
- Filters for company, frequency, and payment due buckets
- Excel import and export
- Pagination with 50 rows per page for large data sets

## Setup

No environment variables are required for local use.

## Run locally

```bash
npm install
npm run dev
```

Open the app at the address shown by Vite.

## Notes

- Data is stored in browser Local Storage.
- No admin login or Supabase setup is required.
- No client records are stored in source code or committed to GitHub.
- Search, filters, sorting, and pagination ensure strong performance for 1000+ clients.
- Generate 500 test clients locally for performance testing.
