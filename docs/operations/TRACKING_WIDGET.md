# Customer tracking in CargoChatter or a logistics provider’s website

A customer opens a shipment using the same private Tracking ID and separate
code that the sender already shares. The customer stays on the partner site
while entering both directly into a Loadgistic frame. There is no account
sign-in, external API credential or data feed for the host.

## Loadgistic operator

Leave `LOADGISTIC_TRACKING_EMBED_ORIGINS` empty until the owner approves the
specific hosting origins. Set this **server-side** value in the environment
used by both middleware and web routes, then redeploy. For example, for a
direct CargoChatter frame and one trusted site that embeds CargoChatter,

```dotenv
LOADGISTIC_TRACKING_EMBED_ORIGINS=https://cargochatter.com,https://dispatch.partner.example
```

Use exact, lowercase HTTPS origins, excluding paths, credentials, query
strings, wildcards and trailing slashes. Include any nondefault port. The
root and www hosts count separately. The list is limited to 32 entries and
4096 characters. An empty or invalid list disables the entire feature. Every
path on each listed origin can display a blank frame, so approve only origins
whose content and scripts are trusted. Review the list when site ownership
changes. A host that allows untrusted users to publish arbitrary HTML should
use a separate origin it controls.

Each ancestor must appear in the frame policy. For a three-level layout,
the outer logistics site must also allow CargoChatter in its own frame policy,
and CargoChatter must allow that outer site to frame it. Loadgistic cannot set
either of those policies. See [MDN’s guide to nested frame permissions](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors).

## CargoChatter and partner implementation

1. Open the frame only after a customer chooses **Track shipment**. Use it
   in the request’s delivery details or an equally clear shipment context.
   Keep a separate private link available in case the site or browser blocks
   framing. Never expose a customer link in a public search result.
2. Add `https://loadgistic.com` to the immediate host’s CSP `frame-src`.
   Render this iframe directly from Loadgistic. Every ancestor sandbox must
   permit the same capabilities.

```html
<iframe
  title="Track your shipment with Loadgistic"
  src="https://loadgistic.com/embed/tracking"
  width="100%"
  height="710"
  style="display:block;border:0"
  loading="lazy"
  referrerpolicy="no-referrer"
  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
></iframe>
```

3. Give the frame at least 320 CSS pixels of width when possible and leave
   scrolling available. A full-width panel is best on a phone. Set
   `<meta name="viewport" content="width=device-width, initial-scale=1">`
   on the outer website and the intermediate widget. Otherwise some mobile
   browsers lay out a desktop page and shrink the controls. Check the actual
   nested frame at 320 and 390 pixels. The frame supplies its own language
   selection, progress, map and access controls.
4. **Default to the blank URL above.** Customers can enter their Tracking ID
   or paste the private Loadgistic link in the ID field. They enter the code
   separately. This option keeps both credentials out of the host’s DOM.
5. A partner **already entrusted with the customer’s private link** may prefill
   only the private ID. Extract the final segment from an exact HTTPS
   `https://loadgistic.com/track/<ID>` link, validate the ID against
   `^[A-Za-z0-9_-]{43}$`, and use
   `https://loadgistic.com/embed/tracking#<ID>`. A public shipment reference
   such as `LGT-…` does not work. The fragment is visible to the host that
   created it. Loadgistic removes it from its own address after reading it.
   Replace the entire iframe when changing shipments. Never place a code,
   grant, customer details or API key in the URL, HTML attributes, web
   storage, analytics or logs. Do not forward either secret through messages,
   build a proxy, or read content out of the frame.

The form needs the sandbox’s `allow-forms` capability for normal browser
submit events. Loadgistic prevents native submissions with CSP and sends JSON
to its own origin. The two popup capabilities allow an explicit **Open in
Loadgistic** action to launch a fresh tab with no opener. This fallback
carries at most the private ID in a fragment, and asks for the code again.
When a browser does not support framing at all, the customer can still use
the original private tracking link and code outside the frame.

## What stays private

Only `/embed/tracking` permits the configured ancestors. It accepts GET and
HEAD without a query, uses a fresh [Next.js CSP nonce](https://nextjs.org/docs/app/guides/content-security-policy),
and suppresses indexing, caching and referrers. The standard
`X-Frame-Options: DENY` header stays in place. Browsers enforcing
[`frame-ancestors` follow the CSP rule instead](https://www.w3.org/TR/CSP3/#frame-ancestors-and-frame-options).
Older clients may deny the frame. No native app link is registered for this
route.

The existing tracking service checks both credentials and the same unlock
rate limits. Only the widget uses a distinct secure, HttpOnly
[partitioned cookie](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies/Partitioned_cookies)
with a matching in-memory browser identifier. The exchange returns no raw
grant or shipment projection. A successful cookie-bound guest read unlocks
the existing customer view and records an external visit. A different tab
in the same cookie partition can replace a grant. The prior tab then closes
on its next read instead of displaying another shipment. The grant lasts at
most five minutes and never beyond link expiry. The service verifies access
again on every read. Revocation, ending customer access and location consent
use the existing rules. The host receives no messages, proof files,
management controls or account session.

## Verification and rollback

Run focused server and view tests from the Loadgistic repository.

```sh
node --experimental-strip-types --test --test-concurrency=1 tests/tracking-widget.test.mjs tests/tracking-session-access.test.mjs tests/tracking-session-ui.test.mjs tests/tracking-recipient-presentation.test.mjs
```

For a browser check, run an isolated local preview against the local
development environment. HTTP origins on localhost or 127.0.0.1 are accepted
only in development and tests. Leave ports 3177 through 3179 free.

```sh
LOADGISTIC_TRACKING_EMBED_ORIGINS=http://localhost:3177,http://localhost:3178 PORT=3176 NEXT_DIST_DIR=.next-e2e npm run dev
```

In another terminal, run `node scripts/verify-tracking-widget-local.mjs`.
The script uses Chrome and synthetic shipment responses. It tests blank and
prefilled entry, incorrect credentials, retry after a temporary HTTP 503,
one visible opening, revoked access, a missing cookie, a new-tab fallback,
direct and nested embedding, and rejected ancestors. Review screenshots in `.local/tracking-widget/` and stop
only the preview you started. Before enabling a host, additionally use an
authorized private test link on that exact host, revoke it, then confirm
that a refresh closes access. Check that ordinary Loadgistic pages still
refuse framing.

To disable new frame access and further frame reads, clear the environment
value and redeploy. Confirm a direct GET of `/embed/tracking` returns 404.
Revoke the individual link separately if its ordinary private URL must also
stop working.
