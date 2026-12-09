# SGITO Digital Campus OS — Independent Opaque-Box E2E Suite

Self-contained Python Playwright E2E test suite verifying the SGITO & Sanjay Gandhi College of Nursing Digital Campus OS prototype across desktop (`1440x900`) and mobile (`390x844`) viewports.

## Prerequisites

- **Python**: `3.10+` (verified on Python `3.14`)
- **Playwright**: `python -m playwright` (`v1.65+`)
- **Browser**: Automatically resolved via the 4-step Windows Chromium launcher (`default` -> cached `%LOCALAPPDATA%\ms-playwright` `chromium_headless_shell-*` / `chromium-*` -> `channel="chrome"` -> `channel="msedge"`).
- **Target App**: Built & served via Vite preview (`npm run build && npm run preview` on `http://127.0.0.1:4173`).

## Running the Suite

From the repository root (`C:\Users\oneru\Desktop\sgito-campus-os`):

```powershell
# Run all 44 tests across Tiers 1-4
python e2e/run_e2e.py --url http://127.0.0.1:4173 --tier all

# Run a single tier
python e2e/run_e2e.py --tier 1
python e2e/run_e2e.py --tier 2
python e2e/run_e2e.py --tier 3
python e2e/run_e2e.py --tier 4

# Run headed and save a JSON report
python e2e/run_e2e.py --headed --report e2e-report.json
```

## CLI Flags

| Flag | Default | Description |
|---|---|---|
| `--url` | `http://127.0.0.1:4173` | Target preview URL (trailing slash normalized) |
| `--tier` | `all` | Tier selection: `all`, `1`, `2`, `3`, or `4` |
| `--headed` | `false` | Launch visible Chromium window instead of headless |
| `--report` | `None` | Optional path to write JSON execution report |
| `--timeout-ms` | `10000` | Default Playwright action and download timeout (ms) |

## Exit Codes

- `0`: All selected tests passed with zero `pageerror` and zero fatal app-origin `console.error`.
- `1`: One or more test assertions failed or runtime/console errors were captured.
- `2`: Invalid CLI arguments, unreachable `--url` preflight check, or no Chromium binary available.

## Test Tiers (44 Tests Total)

- **Tier 1 (`tier1_features.py` — 18 tests)**: Global prototype banner, anonymized sample data audit, 5-role live switcher, `EN` / `EN + ಕನ್ನಡ` toggle, `Reset Demo`, `Verify QR` modal, `Architect & Roadmap` drawer, all 8 interactive modules, PDF/CSV downloads, and desktop (`1440x900`) + mobile (`390x844`) responsive layout audits.
- **Tier 2 (`tier2_boundaries.py` — 13 tests)**: UTR exact duplicate block, whitespace/case normalization block, voided UTR reuse, `<12`-char UPI vs `Cash`, zero fee total & blank void reason guards, SBI Bank CSV exact-match & mismatch safety, `<75%` Theory / `<100%` Clinical / `Hold: Fee Pending` Hall Ticket gates, invalid/tampered Verify QR, empty/invalid form guards across Modules 2/4/6/7/8, empty search & non-Principal sanction guards, and corrupted `localStorage` recovery.
- **Tier 3 (`tier3_cross_feature.py` — 7 tests)**: End-to-end Receipt -> Verify QR -> Void -> Voided PDF -> UTR Reuse lifecycle; Fee payment clearing `Hold: Fee Pending`; Clinical logbook + NOC/Hep-B + Posting Cert PDF + Audit Log; Principal Override -> Hall Ticket PDF; Internal Accounts Clerk -> Principal -> Audit & CSV; Hostel Outpass Student -> Principal + badge sync; Admit Student -> Fee -> Attendance -> Inspection Readiness.
- **Tier 4 (`tier4_scenarios.py` — 6 tests)**: Full multi-step persona journeys for Accounts Clerk, Clinical Faculty, Principal / Director, Regular Student, Visiting Student (`EN + ಕನ್ನಡ` bilingual PDFs + `localStorage` reload persistence + `Reset Demo`), and Mobile (`390x844`) Executive & Architect Inspection.
