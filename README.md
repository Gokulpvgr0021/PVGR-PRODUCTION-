# PVGR Production Hub — Offline edition

## Important
This edition is **local-only**. It does not use Firebase, Supabase, accounts, cloud sync, remote fonts, CDNs, or external JavaScript libraries. Staff, production entries, company profile, and audit history are stored in this browser on this device using localStorage.

## Run / install
1. Upload the contents of this folder to the root of a GitHub Pages repository (or any HTTPS static host).
2. Open the published HTTPS address once in Chrome on Android while online so the app shell is cached.
3. Chrome menu → **Install app** / **Add to Home screen**.
4. After the first successful load, the app opens offline. Data stays on this device and in this browser profile.

## Daily use
- Add staff once in Staff; their names remain available in the production entry dropdown.
- Add production entries with date, staff, style, rolls, meters, department/process, and remarks.
- Change PROCESS to FINISHED and back when needed.
- Edit or soft-delete entries and staff; production history is retained in the audit/backup data.
- Set company name, address, phone, email, and logo in Company profile.

## Reports and PDF
- PDF opens a print-ready report. On Android choose **Save as PDF** in the system print dialog. This works offline.
- CSV / Excel button exports a CSV file (opens in Excel/Sheets). No online library is loaded.

## Backup / restore
Use Settings → Download backup regularly. The JSON backup includes company profile, staff, production entries, and audit history. Keep a copy outside the app. Restore merges matching IDs and preserves existing records.

## Data limitations
- Local-only means different phones do **not** share or sync data. Export a backup on one device and restore it on another to transfer records.
- Clearing browser/site data, uninstalling the browser, or changing browser profiles can remove local data. Download backups regularly.
- The app needs HTTPS hosting for reliable PWA installation and service-worker offline caching. Opening the HTML directly as a file is not the supported install method.
