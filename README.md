# Morgan’s Kitchen 1.0 — initial test build

## Install on iPad (no paid services required)
1. Unzip the package on a computer. Keep all web files together.
2. Host the folder on an HTTPS static hosting service. For example, create a GitHub repository, upload index.html, app.js, style.css, manifest.webmanifest, sw.js and both PNG icons to its root, then enable Pages in repository Settings > Pages, deploying from the main branch root. A public repository may be required on a free plan; the code contains no personal data or secrets. Check current plan terms before enabling. Do not upload your personal JSON backups.
3. Open the published HTTPS URL in Safari on the iPad. Use Share > Add to Home Screen (enable Open as Web App if offered), then Add.
4. Open the app while online once to cache files. Test offline by enabling airplane mode and reopening it.
5. Dashboard > Load sample data. This replaces existing data after confirmation. When finished testing, Settings > Clear all data.

## Test on a computer
With Python installed, open a terminal in this folder and run `python3 -m http.server 8000`, then visit http://localhost:8000 in a browser. Opening index.html directly is not supported. Stop the server with Ctrl+C.

## Suggested acceptance test
Load sample data. Shopping List should show 100 g broccoli needed. Confirm purchase of 150 g. Meal Planner > today's breakfast > Cook > Record cooked meal. Meal History should show the omelet, and My Kitchen should show 4 eggs and 50 g spinach. Try editing a recipe, planning two servings, adding manual shopping items, and exporting a backup. Reload and verify persistence. Export before clearing data; restore the exported JSON in Settings. Test offline after first online launch.

## Scope and limitations
- Local IndexedDB storage, no account, no API calls or paid dependencies. Data is per browser/origin/device; export backups regularly. No automatic cross-device synchronization.
- Ingredients match by exact name ignoring case/outer whitespace. Mass and volume conversions are supported separately; no density or package conversions. Availability-only staples are not deducted. Expired lots are excluded. Quantities are rounded to three decimals. Cooking with missing ingredients requires confirmation and deducts only available amounts.
- Seven-day rolling planner begins today; shopping list follows the selected week. Manual items are global. Reopening a cooked slot does not reverse inventory changes.
- Recommendations rank saved recipes using missing ingredients, equipment, ratings and time; not live AI. Future releases retain the approved backlog (leftovers, aisle organization, dark mode, recipe import, timers, substitutions, AI, etc.). No paid integration is enabled.
- The interface is responsive but has not been tested on physical iPad/iPhone. Browser end-to-end test was blocked by the execution environment. See TEST-RESULTS.txt. Treat this as a test build, not a fully accepted release.
- For upgrades, preserve the hosting URL and export a backup first. Update the service worker cache version when changing assets.
