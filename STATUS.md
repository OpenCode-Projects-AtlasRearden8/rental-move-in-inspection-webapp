# Status

## What was built

Move-In Record is a static, local-first web app for renters documenting apartment condition before move-in. It includes:

- Seven default room templates with room-by-room condition prompts.
- Good, Fair, Poor, Damaged, and N/A ratings plus a note for every check.
- Up to four captioned photos per check. Photos are resized in the browser to a maximum 1200 px JPEG and stored locally.
- Custom rooms and custom checks.
- Live progress, per-room completion counts, condition counts, note count, and photo count.
- Autosave to `localStorage` under `asdale.move-in-inspection.v1`, with manual save and storage-warning states.
- A timestamped report view with record ID, start time, last update time, move-in date, summary, notes, photos, disclaimer, and Asdale Dynamics, LLC credit.
- Print/save-as-PDF styles and a JSON export that embeds photo data.
- Restore from an exported JSON report or a saved inspection backup.
- Accessible labels, fieldsets, radio groups, skip link, visible focus, live announcements, responsive layout, and reduced-motion support.
- Offline Node tests for all shared report logic.

The shared logic lives in `report.js` and runs in both the browser and Node. The UI lives in `app.js`, with no dependencies, CDN assets, analytics, or network calls.

## How to run it

```bash
cd rental-move-in-inspection-webapp
python3 -m http.server 8080
```

Open <http://localhost:8080>.

Run the tests:

```bash
npm test
```

No install step is needed. The test suite uses Node's built-in runner and requires Node.js 18 or newer.

## Verification results

- `npm test`: 17 tests passed, 0 failed. Covers default rooms, inspection creation, rooms, checks, ratings, notes, photo validation and limits, summaries, report generation, plain-text output, JSON export/restore, input sanitization, and filenames.
- `node --check app.js`, `node --check report.js`, and `node --check tests/report.test.js`: passed.
- Headless Chrome 156 verification: 43 interaction checks passed, including:
  - Initial render of seven rooms and 54 default checks.
  - Autosave of property details, notes, and ratings to `localStorage`.
  - Photo upload, browser-side resize to JPEG, and photo persistence.
  - Custom room and custom check creation, including focus movement.
  - Report rendering with property, rooms, notes, condition labels, embedded photo, timestamp, and disclaimer.
  - Print media styles hiding report controls.
  - JSON download, file parse, report format, room data, and embedded photo data.
  - Restore backup and start-over flows.
  - No horizontal overflow at desktop or 390 px mobile widths.
  - Every visible form control has a label or accessible name.
  - No console errors or uncaught exceptions after the final reload.
- Visual review of desktop, mobile, report, and print screenshots.

## Known gaps

- `localStorage` is finite. The app caps photos at four per check, resizes them, and warns when the stored record approaches roughly 4 million characters. Heavy photo use should be followed by a JSON export and cleanup.
- Photos are compressed copies, not original-resolution files. Keep original camera photos separately if full detail matters.
- There is no account, cloud sync, multi-device sync, or collaboration by design. A JSON export is the portable backup.
- Very large image files, HEIC images, or formats the browser cannot decode may be rejected with a status message.
- The report intentionally lists unrated checks as "Not rated" so coverage is visible. It can be long for a full apartment.
- Accessibility was verified with semantic checks, labels, focus behavior, and print/mobile layouts. A full automated axe or screen-reader audit was not run.
- The app records observations only. It is not legal advice and does not evaluate lease terms or local tenant law.
