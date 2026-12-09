/** One id per visible entry. Refreshes and Strict Mode effect retries reuse it. */
export function trackingOpenVisit(scope, createId = () => crypto.randomUUID()) {
 let key = scope, visible = false, openId = null;
 return {
  enter(nextScope = key) {
   if (key !== nextScope) { key = nextScope; visible = false; }
   if (!visible) { visible = true; openId = createId(); }
   return openId;
  },
  leave() { visible = false; },
 };
}
