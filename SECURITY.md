# Security and privacy

## Data boundaries

The browser stores kitchen data locally. JSON exports can include personal recipes, notes, ratings, preferences and photos. Keep exports private. Never include personal records, account identifiers, keys, tokens, screenshots or unredacted logs in commits, public issues or test fixtures.

The app has no checkout or payment-card entry flow. It does not need card numbers in any field. Provider billing is managed separately. Never paste financial details into chat, a recipe or an import field.

The Worker requires an allowed origin and a bearer credential for protected operations. The browser stores this credential locally. Other pages and scripts running on the same origin can share browser storage. Treat all content on that origin as trusted code. Keep unrelated or untrusted applications on separate origins. Only connect to a verified Worker address.

A deliberate AI request can send the question, selected inventory, saved titles, matches, ratings and previous exchange. Taste and learned summaries depend on the sharing setting. Recipe lookups contact publishers through the Worker, which can fetch a corresponding image. A confirmed reference search shares only the search phrase with the selected search service(s): Liquor.com for approved cocktail lookups, Wikimedia Commons and/or Openverse. The Worker may retrieve public thumbnails from those services or known Flickr image hosts or an approved Liquor.com image CDN; no app credential, profile, inventory, notes, or ratings are sent. No additional API key or paid AI calls are used. Avoid private details in URLs or search phrases.

## Maintaining access and cost controls

Use server-managed secrets, a dedicated least-privilege service identity and short-lived tokens. Keep billing and administrative permissions separate. Preserve explicit redirect rejection on credentialed requests and validate each publisher redirect. Do not forward app credentials to publishers.

The shared ledger reserves estimated cost before model requests. Keep unresolved holds until reconciled. Application estimates do not cover unrelated provider usage. Verify provider usage, payment settings and automatic recharge separately. Avoid background model calls, silent retries and automatic renewal.

## Reporting and response

Report suspected exposure privately to the maintainer through an established private channel. Include the affected version, time and a redacted description. Never post a working credential or personal backup.

For suspected unauthorized spending, lock AI at the Worker, review provider usage and account activity, rotate affected credentials and revoke unused keys in the provider console. Disconnecting one browser alone cannot invalidate a copied credential. Preserve the ledger. Verify the fix with mocked requests before restoring access.

## Public recipe requests in 1.4.7

Use the deployed Cloudflare Workers global fetch implementation for public imports. Cloudflare enforces network restrictions at resolution time. Local emulators do not provide equivalent guarantees. Use mock fetch in local tests. See [Cloudflare outbound fetch protections](https://developers.cloudflare.com/workers/runtime-apis/fetch/#outbound-fetch-ip-protections).

Each request and redirect requires a public DNS-style HTTPS name on the default port. Strip query parameters and fragments. Reject literal IPs, credentials and special-use names. Fetch only bounded recipe documents, with at most three redirects. Never return raw pages. Source photos require a matching publisher host, its www alias or a recognized image CDN. The Worker rejects image redirects. Do not allow arbitrary additional image hosts. Keep public routing enabled and verify imports in the deployed runtime before claiming compatibility.

## Reference photo search in 1.4.8

Openverse search and thumbnail requests use fixed HTTPS endpoints. Validate UUIDs, license and attribution metadata, reject mature results and exclude Wikimedia from the Openverse query to reduce duplication. Flickr fallback uses only HTTPS staticflickr.com image subdomains explicitly matched by the Worker. All image requests continue to reject redirects and enforce type, magic bytes and byte limits. The Worker limits candidate searches, download attempts and elapsed time. Only the selected image is persisted; no remote image is embedded in a saved card. Openverse licensing metadata is supplied by the index, so follow the source and license links if in doubt.

Opt-in Liquor.com lookups derive a bounded recipe path from the confirmed phrase, follow only HTTPS Liquor.com recipe page redirects, match the extracted recipe title, and fetch a recipe image only from the Liquor.com host or imagesvc.meredithcorp.io. The publisher lookup has its own four-second deadline, at most three distinct image download attempts and the same image validation as other sources. On failure, the default mode continues to the existing search sources. Publisher attribution and licensing status stay distinct from recipe provenance.
The authenticated /search route sends only approved search terms to fixed publisher search endpoints. Search results must link to the same host and pass normal importer checks. Search phrase suggestions can include an inventory item. Review before sending. Ranking stays local.

In 1.5.0 default publisher photo lookups restrict recipe redirects and image downloads to www.acouplecooks.com for drinks or brianlagerstrom.com for meals. The picker only accepts matching titles and images in the publisher uploads directory. Single-provider searches stay on their selected service. Publisher discovery sends approved words to fixed search hosts. Inventory and preference ranking happen on device. Never merge the diagnostic Worker configuration into production.

Allrecipes search opens a separate browser tab with a confirmed query. Normal browser cookies and site policies apply. The app does not send stored inventory, settings or importer credentials to that tab.
