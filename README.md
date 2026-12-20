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

In 1.4.6, **Prefer published recipes** checks a limited directory of links first. If no recipe qualifies, a single AI request may provide additional links and a generated fallback. The importer must retrieve a usable recipe before the app labels it published. **Published recipes only** uses the directory without a model request. **AI-generated only** skips the publisher lookup. Coverage depends on site access, supported formats and matching quantities. Check the original recipe and any dietary restrictions yourself. A reference photo can differ from the actual recipe.

## Protect your collection

Use **Settings → Export JSON** regularly, especially before updates or a device change. Store backups privately. Restore replaces the current collection. Connection credentials must be configured separately. Clearing site data, removing the app or loading sample data can destroy existing records. Use a separate browser profile for experiments.

After an online launch, the service worker caches the app shell. Local planning and shopping can work offline. Online imports, live AI, reference photo searches and update checks require a connection.

See the [development guide](DEVELOPMENT.md) for testing and releases and the [security guide](SECURITY.md) for data flows and incident response.
