# SGITO Campus OS — Digital College & Hospital Academics Prototype

Conceptual academic prototype engineered by **Manoj Kumar V** (VTU Belagavi — [manojkumarv-dev.vercel.app](https://manojkumarv-dev.vercel.app/)) for **Sanjay Gandhi Institute of Trauma and Orthopaedics (SGITO)** & **Sanjay Gandhi College of Nursing**, Bengaluru.

> **Disclaimer:** Uses 100% fictionalized, anonymized sample data only. No real student records or bank UTRs are stored or displayed.

## Features
- **8 Interactive Modules:** Command Center, Admissions & Student Master, Fees/UTR Duplicate Guard & QR Vector PDFs, 7-Ward Clinical Postings & INC Logbooks, Attendance & Hall Ticket Gate, KREIS-style Internal Accounts, Hostel Gate Pass/Library/Skills Lab, and RGUHS/INC Inspection & Audit.
- **5-Role Instant Switcher:** Principal / Director, Accounts Clerk, Clinical Faculty, Student, and Visiting Student.
- **Client-Side Vector PDF + QR Engine (`pdf-lib` + `qrcode`):** Fee Receipts (English & Bilingual EN+ಕನ್ನಡ), Clinical Posting Completion Certificates, and Exam Hall Tickets.
- **Outreach Kit:** `docs/OUTREACH_EMAIL.md`, `docs/ONE_PAGE_PROPOSAL.md`, and `docs/DEMO_SCRIPT.md`.

## Quick Start

```bash
npm install
npm test
npm run build
npm run dev
```

## Deploy to Vercel
- Framework Preset: **Vite**
- Build Command: `npm run build`
- Output Directory: `dist`
- Includes `vercel.json` for SPA route fallback.
