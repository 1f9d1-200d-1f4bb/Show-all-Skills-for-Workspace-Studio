/*
 * Show all Skills for Workspace Studio
 *
 * Google Workspace Studio's skills page shows at most 50 skills, with no
 * pagination, search, or sort. Skill #51 onward exists on the server but
 * cannot be reached from the UI.
 *
 * The list is fetched by the `zYffod` batchexecute RPC, whose payload is
 * [pageToken, pageSize] — and the UI hardcodes 50. This script rewrites that
 * one number in flight, before the request leaves the browser. Google's own
 * code then receives every skill and renders the list itself, so every row
 * keeps its live controls (toggle, More options, links).
 *
 * That is why it patches the request instead of injecting rows into the page:
 * injected rows have no event handlers and are wiped on the next re-render.
 *
 * Fail-safe by design: on anything unexpected — a parse error, a payload
 * shape change on Google's side — the original request goes through
 * untouched and the page behaves exactly as it does without the extension.
 *
 * Runs in the MAIN world at document_start so the patch is in place before
 * the app's first request. Not affiliated with or endorsed by Google.
 */
(() => {
  const PAGE_SIZE = 500;   // raise this if your skill count ever passes 500
  const RPC = 'zYffod';    // the batchexecute RPC that fetches the skills list

  function rewriteFreq(freq) {
    let parsed;
    try {
      parsed = JSON.parse(freq);
    } catch (e) {
      return null;
    }
    let changed = false;

    (function walk(node) {
      if (!Array.isArray(node) || changed) return;
      // an rpc entry looks like [rpcId, "<json args>", null, "<index>"]
      if (node[0] === RPC && typeof node[1] === 'string') {
        // Only rewrite the payload shapes actually observed on the live site:
        // "[]" (no args) or "[pageToken, pageSize]" with a null/string token.
        // Anything else means Google changed the contract — in that case the
        // request must go through byte-identical, so we bail rather than guess.
        let args;
        try {
          args = JSON.parse(node[1]);
        } catch (e) {
          return;
        }
        if (!Array.isArray(args) || args.length > 2) return;
        const token = args.length && args[0] != null ? args[0] : null;
        if (token !== null && typeof token !== 'string') return;
        if (args.length === 2 && args[1] != null && typeof args[1] !== 'number') return;
        node[1] = JSON.stringify([token, PAGE_SIZE]);
        changed = true;
        return;
      }
      for (const child of node) walk(child);
    })(parsed);

    return changed ? JSON.stringify(parsed) : null;
  }

  function rewriteBody(body) {
    if (body == null) return null;
    let str;
    if (typeof body === 'string') str = body;
    else if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) str = body.toString();
    else return null;

    if (str.indexOf(RPC) === -1) return null;

    const params = new URLSearchParams(str);
    const freq = params.get('f.req');
    if (!freq) return null;

    const next = rewriteFreq(freq);
    if (!next) return null;

    params.set('f.req', next);
    return params.toString();
  }

  // --- fetch ---------------------------------------------------------------
  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (url.indexOf('batchexecute') !== -1 && init && init.body != null) {
          const next = rewriteBody(init.body);
          if (next) init = Object.assign({}, init, { body: next });
        }
      } catch (e) { /* never break the page */ }
      return origFetch.call(this, input, init);
    };
  }

  // --- XMLHttpRequest (Wiz uses this on many surfaces) ----------------------
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url) {
    try { this.__wsAllSkillsUrl = String(url || ''); } catch (e) {}
    return origOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function (body) {
    try {
      if (this.__wsAllSkillsUrl && this.__wsAllSkillsUrl.indexOf('batchexecute') !== -1) {
        const next = rewriteBody(body);
        if (next) return origSend.call(this, next);
      }
    } catch (e) { /* fall through to the original */ }
    return origSend.apply(this, arguments);
  };

  // Verification line: seeing this in the DevTools console means the patch is installed.
  console.info('[Show all Skills] Active — skills list limit raised 50 → ' + PAGE_SIZE);
})();
