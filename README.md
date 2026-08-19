# Show all Skills for Workspace Studio

[![version](https://img.shields.io/github/manifest-json/v/1f9d1-200d-1f4bb/Show-all-Skills-for-Workspace-Studio?color=4285F4&label=version)](https://github.com/1f9d1-200d-1f4bb/Show-all-Skills-for-Workspace-Studio/releases) [![license](https://img.shields.io/github/license/1f9d1-200d-1f4bb/Show-all-Skills-for-Workspace-Studio?color=4285F4)](LICENSE) ![manifest v3](https://img.shields.io/badge/manifest-v3-4285F4) ![chrome 111+](https://img.shields.io/badge/chrome-111%2B-4285F4?logo=googlechrome&logoColor=white) ![permissions none requested](https://img.shields.io/badge/permissions-none%20requested-34A853)

A tiny Chrome extension that makes Google Workspace Studio show **all** of your
skills instead of the first 50.

## The problem

Workspace Studio's skills page displays at most 50 skills. There is no
pagination, no search, and no sort — so once you create skill #51, your oldest
skills silently disappear from the list. The only built-in way to see one again
is to delete something else.

The skills still exist. The backend returns every one of them when asked. The
list is simply requested with a hardcoded page size of 50.

## What this extension does

It changes that one number.

The skills list is fetched by an internal RPC whose payload is
`[pageToken, pageSize]`. The extension rewrites `pageSize` from 50 to 500 in
flight, before the request leaves your browser. Google's own code receives the
full list and renders it natively — every row keeps its working toggle, menu,
and link, because every row is built by Workspace Studio itself, not injected
by the extension.

If anything unexpected happens — Google changes the request format, a payload
fails to parse — the original request goes through untouched and the page
behaves exactly as it does without the extension.

## Install

Requires Chrome 111 or newer (March 2023) — older versions refuse to load the
extension rather than running it silently broken.

1. Clone or download this repository
2. Open `chrome://extensions`
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and select the folder containing `manifest.json`
5. Open [studio.workspace.google.com/skills](https://studio.workspace.google.com/skills) and click **View all**

**To verify it's working:** open the DevTools console on the skills page. You
should see:

```
[Show all Skills] Active — skills list limit raised 50 → 500
```

## Configuration

One setting, at the top of `patch.js`:

| Constant | Default | Meaning |
|---|---|---|
| `PAGE_SIZE` | `500` | Raise this if your skill count ever passes 500 |

## Scope and safety

Written to be auditable in one sitting — `patch.js` is under 120 lines.

- Runs **only** on `studio.workspace.google.com`; requests no other permissions
- Touches **only** the skills-list request; verified that no other Studio
  surface (Discover, Flows) uses the same RPC
- Changes one integer in one read request — it never reads, stores, or
  transmits your data, and never modifies a skill
- Every failure path falls back to the unmodified original request

## Limitations

- **Unofficial.** Not affiliated with or endorsed by Google. It patches an
  internal, undocumented RPC, which Google may change at any time. If that
  happens the extension stops helping but does not break the page — the list
  simply shows 50 again until the extension is updated.
- **Management UI only.** This fixes what the skills *page* shows. Whether
  Gemini's automatic skill matching considers skills beyond some internal
  limit is a separate, untested question.

## License

[MIT](LICENSE) — use it, fork it, ship it. Attribution appreciated.
