# Security and privacy

## Data boundaries

The browser stores kitchen data locally. JSON exports can include personal recipes, notes, ratings, preferences and photos. Keep exports private. Never include personal records, account identifiers, keys, tokens, screenshots or unredacted logs in commits, public issues or test fixtures.

The app has no checkout or payment-card entry flow. It does not need card numbers in any field. Provider billing is managed separately. Never paste financial details into chat, a recipe or an import field.

The Worker requires an allowed origin and a bearer credential for protected operations. The browser stores this credential locally. Other pages and scripts running on the same origin can share browser storage. Treat all content on that origin as trusted code. Keep unrelated or untrusted applications on separate origins. Only connect to a verified Worker address.

A deliberate AI request can send the question, selected inventory, saved titles, matches, ratings and previous exchange. Taste and learned summaries depend on the sharing setting. Recipe lookups contact publishers through the Worker, which can fetch a corresponding image. A confirmed reference search shares the search phrase with Wikimedia. Avoid private details in URLs or search phrases.

## Maintaining access and cost controls

Use server-managed secrets, a dedicated least-privilege service identity and short-lived tokens. Keep billing and administrative permissions separate. Preserve explicit redirect rejection on credentialed requests and validate each publisher redirect. Do not forward app credentials to publishers.

The shared ledger reserves estimated cost before model requests. Keep unresolved holds until reconciled. Application estimates do not cover unrelated provider usage. Verify provider usage, payment settings and automatic recharge separately. Avoid background model calls, silent retries and automatic renewal.

## Reporting and response

Report suspected exposure privately to the maintainer through an established private channel. Include the affected version, time and a redacted description. Never post a working credential or personal backup.

For suspected unauthorized spending, lock AI at the Worker, review provider usage and account activity, rotate affected credentials and revoke unused keys in the provider console. Disconnecting one browser alone cannot invalidate a copied credential. Preserve the ledger. Verify the fix with mocked requests before restoring access.

## Public recipe requests in 1.4.7

Use the deployed Cloudflare Workers global fetch implementation for public imports. Cloudflare enforces network restrictions at resolution time. Local emulators do not provide equivalent guarantees. Use mock fetch in local tests. See [Cloudflare outbound fetch protections](https://developers.cloudflare.com/workers/runtime-apis/fetch/#outbound-fetch-ip-protections).

Each request and redirect requires a public DNS-style HTTPS name on the default port. Strip query parameters and fragments. Reject literal IPs, credentials and special-use names. Fetch only bounded recipe documents, with at most three redirects. Never return raw pages. Source photos require a matching publisher host, its www alias or a recognized image CDN. The Worker rejects image redirects. Do not allow arbitrary additional image hosts. Keep public routing enabled and verify imports in the deployed runtime before claiming compatibility.
