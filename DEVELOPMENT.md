# Development and releases

## Architecture

- `index.html`, `style.css` and `app.js` implement a static, dependency-free browser client. The manifest and two icons support installation. `sw.js` caches a versioned list of static assets.
- IndexedDB holds the kitchen collection. Local storage holds device settings and the Worker connection. Keep the existing database, origin, paths and backup compatibility. Use optional fields with safe defaults. Run writes through the existing commit helper.
- Shopping rows combine computed shortages for the selected week with manual entries. The optional boolean `shoppingOnly` belongs to manual entries. The purchase handler records completion for the selected week before bottle or inventory logic. Undo reopens the manual entry. Missing flags preserve previous behavior.
- `worker/import.mjs` handles import, optional photo lookup, model requests and the shared budget ledger. `worker/identity.mjs` exchanges a short-lived identity token. Keep account-specific values out of code. The Worker and frontend can roll out at different times.

## Local checks

In a clean checkout with Python 3 and Node.js 22 or later, run the following from the repository root. Use synthetic data and a separate browser profile.

```sh
node --check app.js
node --check worker/import.mjs
node --check worker/identity.mjs
set -e
for test in test-core.cjs tests/*.cjs tests/*.mjs; do node "$test"; done
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000 in a browser. The Node tests mock external services. The optional browser test needs Python Playwright and Chromium. Run `CHROMIUM_PATH=/path/to/chromium python3 tests/smoke.py` from a separate shell. Never use real credentials or paid calls for routine testing.

Check portrait and landscape layouts, light and dark themes, offline reopening, backup round trips, older records, purchase and undo, duplicate names, expiry, recipe scaling, optional photos and attribution. Exercise absent or blocked publishers, invalid AI replies and the budget refusal path. Confirm that shopping reminders do not change inventory or suppress recipe shortages.

## Release checklist

1. Obtain approval for the release scope. Check the current main commit and compare the exact files. Review changes for private data, credentials, archives and unrelated changes. Prepare a private backup before changing stored data.
2. Keep app versions, asset queries, service worker cache and Worker health version consistent with the intended release. Run tests and record any gaps.
3. Commit only reviewed files against the expected parent. Stop and reconcile if main moved. Never force-push. A main update can trigger both Pages and Worker builds. The Worker build uses the worker directory and the configured Wrangler deploy command.
4. Verify each deployment independently. Check the served assets, installed version, Settings update check and offline restart. The health endpoint checks importer setup only. Verify keyless access separately through Settings. A successful commit alone does not establish that a deployment succeeded.
5. If a regression occurs, preserve backups, ledger and holds. Review a scoped revert against current main, use a fresh cache version for changed assets and repeat verification. Avoid database resets or destructive migrations.

For reference photo search, test Brian Lagerstrom meal images, A Couple Cooks cocktails, Liquor.com-only, Wikimedia-only, Openverse-only and mixed results, attribution, unavailable/rate-limited services, malformed and unlicensed results, image URL and redirect blocking, duplicate filtering, and the older client response. After release, try user-confirmed public searches for Sazerac, Aviation, Gimlet, and a meal using the applicable providers. Check the compact recipe card and title navigation, cooking detail source attribution, single optional rating, edit/remove and non-mutating scaling. Use mock services locally and only fixed public examples on the isolated preview; the anonymous Openverse API does not require a paid key.

Meal rating migration: older rated meal logs collapse to one current recipe rating. Prefer an existing explicit recipe rating; otherwise use the latest dated matching meal, with the newest record on the same date taking precedence. Preserve cooking history, notes, leftovers, recipe IDs, preferences and inventory. Test prior backups, ambiguous legacy names, clearing a rating, repeated cooking without a rating, current recommendation evidence, new backups and re-restoring. New cooking history omits rating; an older version may reject new-format exports. Recommend a private pre-update backup.
