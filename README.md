# Morgan’s Kitchen

Morgan’s Kitchen is a single-user, installable web app for planning meals, managing a home bar and shopping for groceries. Kitchen records live in the browser on the device that created them. Opening the app on a different device starts a separate collection.

## Get started on iPad

1. Open the hosted app in Safari while online. Choose Share → Add to Home Screen and open the installed app.
2. Add ingredients and quantities in **My Kitchen**. Use pantry staples for supplies you always keep on hand. Add bottles for **My Bar**.
3. Add a recipe in **My Recipes**. Enter the full batch quantities and the number of servings. Review imported amounts before saving.
4. In **Meal Planner**, choose the week, meal and portions. **Shopping List** calculates the shortfall against inventory. Check off purchases once. Recording a cooked meal deducts ingredients separately.
5. Rate meals and cocktails to help Morgan rank future suggestions. Dismissing an idea is neutral. Saving or choosing **Not my taste** provides additional feedback.

## Shopping without tracking inventory

Starting with 1.4.6, open **Shopping List → Edit & restock**. Enter an item such as paper towels, select **Shopping only · skip inventory**, set the quantity and tap **Add item**. The item appears under **Shopping only**. Mark it purchased there or check it in **Shopping**. Uncheck it in Shopping for that week to undo. Turn off **Hide checked** to see completed items.

The setting applies to that entry only. An unchecked reminder carries over between weeks. A reminder with the same name as a recipe ingredient does not fill the ingredient shortage. Ordinary purchases continue to restock inventory.

## Ask Morgan

**Find ideas** ranks saved recipes locally. Optional online features require a configured Worker. Live chat and discovery also require AI to be enabled. Review each suggestion before saving it to your collection.

**Prefer published recipes** checks a limited directory of links first. If no recipe qualifies, a single AI request may provide additional public links and a generated fallback. Review the proposed addresses before confirming a lookup. Cancel to skip those links. The importer must retrieve a usable recipe before the app labels it published. **Published recipes only** uses the directory without a model request. **AI-generated only** skips the publisher lookup. Coverage depends on site access, supported formats and matching quantities. Check the original recipe and any dietary restrictions yourself. A reference photo can differ from the actual recipe.

## Protect your collection

Use **Settings → Export JSON** regularly, especially before updates or a device change. Store backups privately. Restore replaces the current collection. Connection credentials must be configured separately. Clearing site data, removing the app or loading sample data can destroy existing records. Use a separate browser profile for experiments.

After an online launch, the service worker caches the app shell. Local planning and shopping can work offline. Online imports, live AI, reference photo searches and update checks require a connection.

See the [development guide](DEVELOPMENT.md) for testing and releases and the [security guide](SECURITY.md) for data flows and incident response.
In 1.4.7, leave a meal ingredient amount blank to keep it visible as needed without adding a shopping quantity or deducting stock. Review all blank amounts after importing. Unsupported links can still be imported from pasted recipe cards or saved HTML.


## Importing from the public web

In 1.4.7, choose My Recipes → Import from a website, paste a direct HTTPS page link and select Preview in editor. There is no publisher enrollment step. The importer tries structured data, recipe card markup and section headings. Confirm the ingredient amounts, yield and steps before saving. Keep the original address handy if you need to check the page.

Query strings and fragments are discarded for privacy. Pages that depend on those parameters, browser scripts, sign-in or access challenges may fail. Copy the recipe including its headings or select a saved HTML file instead. Clear any pasted text before trying a new link. A missing photo does not prevent import. Manual imports never call an AI model.

## Rating recipes in 1.4.8

Each meal and cocktail has one optional, editable rating from one to five stars. In My Recipes, choose Rating while adding or importing a recipe, then save. Tap a saved recipe’s title to open the cooking view and update or clear its rating without recording a meal, changing stock or spending AI credits. My Bar already supports a single rating per cocktail. Recording a cooked meal remains a separate action: it logs the meal, notes and leftovers and deducts stock, but never requires or creates another rating. Morgan uses the current rating for local recommendations and existing AI recommendation context.

When opening or restoring an older collection, the app converts earlier per-meal ratings to a single recipe score using the most recent rated meal (last log entry on the same date). An explicit recipe rating, including a prior 1.4.8 draft rating, takes priority. Legacy log entries without a recipe ID match only an unambiguously named recipe. Previous per-meal stars are no longer stored in meal history; dates, servings, notes and leftovers are retained. Updating or clearing the rating replaces it permanently. Export a private backup before updating; older app versions may not accept the new history format.

## Browsing recipes in 1.4.8

My Recipes shows a compact photo, title, cooking time, servings and current rating. Tap the title to open the full cooking view, which includes the original recipe source, photo attribution, tags, editable rating, scaled ingredients, equipment, instructions, timers, and Edit/Remove actions. Tags remain searchable. Opening the view, scaling or rating without recording a meal never deducts inventory.

## Comparing reference photos in 1.4.8

Choose **Find reference photos** while editing a meal or cocktail or reviewing a new suggestion. By default, the search checks Wikimedia Commons and Openverse (including Flickr and other openly licensed collections). For cocktails, the default search first tries the matching Liquor.com recipe page using the confirmed drink name. Its recipe image is the first choice when the page and photo can be verified. Wikimedia and Openverse supply alternatives and fallbacks. You can also choose Liquor.com only, Wikimedia only or Openverse only. Confirm or edit the dish or drink name before searching. The picker shows up to four distinct, attributed previews from the selected services when available. Check the image and attribution, then select **Use this photo** and save the recipe. Search again with different words or keep the current photo. Unselected previews are discarded. Only the selected photo is included in the saved recipe and private backup. This search uses no AI credits and requires no extra API key. If a provider is unavailable or rate-limited, the other may still return results. Openverse links lead to the image record and original collection; the general image indexes accept supported Creative Commons attribution/share-alike and public-domain results only. Liquor.com photos are marked as publisher reference images with reuse rights unverified, intended for private reference; do not republish them without permission. The recipe source is not changed when a reference photo is selected. Direct recipe-page guesses may fail when a publisher uses a different URL, blocks access, or does not expose a suitable image.

The multi-photo and multi-source response requires Worker 1.4.8. Earlier clients still receive one photo. During rollout, selected Wikimedia-only searches can display a single result from the old Worker. Multi-source, Liquor.com-only or Openverse-only searches use a separate endpoint so older Workers cannot silently send an Openverse-only phrase to Wikimedia.

## 1.4.9

Tap anywhere on a My Recipes card to open the cooking view. Tap a star to set your one recipe rating or Clear to remove it. Changes save immediately in the cooking view and when saving a new or edited recipe in the editor. Photo search reports unavailable Liquor.com matches and Openverse limits or missing previews. No provider credentials are required beyond the existing importer connection.
