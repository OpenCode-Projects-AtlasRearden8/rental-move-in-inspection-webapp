# Move-In Record

A local-first web app for renters who want a calm, organized record of an apartment's condition before they unpack. Walk through each room, rate what you see, attach captioned photos, and keep a timestamped printable report plus a self-contained JSON backup.

No account. No upload. No CDN. No cloud. Everything stays in your browser until you choose to export it.

Built by [Asdale Dynamics, LLC](https://dylanasdale.github.io).

## Why this exists

Move-in damage is easy to forget and hard to prove later. A phone camera roll has the photos, but not the room context, the condition scale, or a single dated document. Landlord checklists are sometimes missing, blank, or paper-only. This tool gives the renter a structured record they control.

It is a paperwork helper, not legal advice. It does not decide fault, interpret a lease, or replace local tenant resources.

## Features

- Room-by-room prompts for a kitchen, bathroom, bedroom, living area, entry and hallway, laundry and utility area, and other spaces.
- Five condition choices per check: Good, Fair, Poor, Damaged, and N/A.
- Plain-language notes for each check.
- Up to four captioned photos per check, resized in the browser and stored as local JPEG data.
- Custom rooms and custom checks for anything the defaults miss.
- Live progress by room and overall, with condition counts.
- Autosave to `localStorage` on this device.
- A timestamped report with the property, move-in date, record ID, summary, notes, photos, and a non-legal-advice disclaimer.
- Print or save the report as a PDF from the report view.
- Download a JSON report with embedded photo data, and restore it later from the same file.
- Keyboard-friendly controls, visible focus, labeled form fields, semantic headings, and a print stylesheet.
- Responsive layout for phones and desktops.

## Usage

Requirements: Python 3 for the local static server, and Node.js 18 or newer for the tests. There are no npm dependencies to install.

```bash
cd rental-move-in-inspection-webapp
python3 -m http.server 8080
```

Open <http://localhost:8080> in your browser.

If you prefer another static server, any server that serves this folder works. Opening `index.html` directly also loads the app, but a local server gives the most consistent `localStorage` behavior across browsers.

### Run the automated tests

```bash
npm test
```

The suite uses Node's built-in test runner and needs no network access. It covers the shared report logic: default rooms, ratings, notes, photo limits, summaries, report building, plain-text output, JSON export and restore, validation, and filename generation.

You can also run it directly:

```bash
node --test
```

## How to use it

1. Enter the property or unit and the move-in date. Add overall notes for parking, keys, odors, or anything that does not fit a room.
2. Pick a room from the left sidebar. Each check has a condition scale, a note field, and an optional photo area.
3. Rate every check that applies. Mark N/A when a prompt is not relevant or was not inspected. Add a short note for anything you would want to remember later.
4. Add photos of specific defects. Captions help a reader understand what the photo shows. Photos are resized before they are saved.
5. Use **Add check** for a detail the prompts missed, or **Add a room** for a balcony, storage unit, or other space.
6. Click **View report** when you are ready. Review the generated timestamp and summary, then print/save as PDF or download the JSON backup.
7. Keep the JSON file with your lease papers. Use **Restore backup** to reopen it on this device later.

The app saves automatically while you work. The save status under the progress card tells you when the browser has stored the latest changes. Use **Save now** if you want to force a save before closing the tab.

## What the report contains

The printable report includes:

- Report title and generation timestamp.
- Property or unit, move-in date, record ID, inspection start time, and last update time.
- Overall rating progress, condition counts, note count, and photo count.
- Overall notes.
- Every room and check, with the condition label and note.
- Captioned photos with the time each photo was added.
- The non-legal-advice disclaimer and an Asdale Dynamics, LLC credit.

The JSON export contains the same information, including resized photo data, so one file can serve as both a readable record and a restore point. Because photos are embedded, JSON files can be large. Export and keep a copy before clearing browser data.

## Privacy and storage

- Inspection data is stored under the key `asdale.move-in-inspection.v1` in this browser's `localStorage`.
- The app makes no network requests for fonts, scripts, images, analytics, or uploads.
- Photos are read from your device, resized on a canvas, and stored locally. They are not sent anywhere.
- Clearing site data, using a different browser, or changing devices removes access to the local copy. Export JSON to move the record.
- The app keeps a small safety copy under `asdale.move-in-inspection.v1.unreadable` only if a saved record cannot be parsed. You can remove it through your browser's site-data settings.
- Browser storage is limited. The app caps photos at four per check and warns when storage is getting full. If saving fails, export JSON immediately.

There is no account, no sync, and no server-side copy.

## Accessibility

The interface uses native buttons, radio groups, fieldsets, labels, and text areas. It includes a skip link, a visible focus ring, `aria-current` room navigation, live status messages for saves and actions, and a print layout that removes controls. The layout is responsive and honors `prefers-reduced-motion`. If you find an accessibility barrier, open an issue in the project's repository.

## Project layout

```text
.
├── index.html          Page structure and accessible landmarks
├── styles.css          Screen, responsive, and print styles
├── report.js           Shared inspection and report logic (browser + Node)
├── app.js              Browser UI, localStorage, photos, report rendering
├── tests/
│   └── report.test.js  Offline Node tests for report logic
├── favicon.svg         Local house icon
├── package.json        Test script and project metadata
├── LICENSE             MIT license
├── README.md           This file
└── STATUS.md           Build and verification notes
```

## Limits

- This is not legal advice, a guarantee of deposit recovery, or a substitute for local tenant law and lease review.
- The record is only as good as what you enter. Note dates, locations, and visible damage clearly.
- Photos are compressed to keep browser storage usable. For high-resolution originals, keep your camera's copies too.
- The app does not sync between devices and does not recover data after browser storage is cleared.
- There is no cloud account, collaboration, or landlord portal by design.

## License

MIT License. See [LICENSE](LICENSE).

Copyright (c) 2026 Asdale Dynamics, LLC.
