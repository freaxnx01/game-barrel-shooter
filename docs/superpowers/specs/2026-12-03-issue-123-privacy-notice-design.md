# Privacy notice naming Umami (Germany) (#123)

Barrel Blast counts page views with Umami but shows no privacy notice. The hub rule
(`freaxnx01.github.io` CLAUDE.md, "Analytics (Umami)") says every game with Umami names **Umami**
and the **server location (Germany)** in a privacy notice, linked from the game's own menu and
not from `#game-nav` (a wider nav covers game buttons at 1280×720).

## What is tracked today

`index.html:262-263` loads the tracker and nothing else:

```html
<script defer src="https://stats.freaxnx01.ch/g.js" data-website-id="912d311e-…"
  data-domains="barrel-shooter.freax.games" data-exclude-search="true"
  data-exclude-hash="true" data-do-not-track="true"></script>
```

- Cookieless page views, only on `barrel-shooter.freax.games` (so local and dev runs are not counted).
- No custom events, no player input, no names. Query string and hash are not recorded.
- `data-do-not-track`: a browser that sends Do Not Track is not counted.
- Umami is self-hosted on the VPS in Germany (`stats.freaxnx01.ch`).

The notice must say exactly this and nothing more. It does not add or change any tracking.

## Decisions

- **Placement: a "Privacy / Datenschutz" link at the bottom of the ⚙ settings panel** (#114). The
  ⚙ button sits in `#mob-bar` on every screen size, so every player can reach it. `#game-nav` is
  not touched.
- **Display: an in-game sheet, not a separate page.** The reference (Tschau Sepp PR #44) links a
  README section on GitHub, because that game is a bundled single file with no UI modules. Barrel
  Blast already has a sheet system (`ui/sheet.js`, `#sheet-backdrop`, Escape, backdrop click), the
  ⚙ panel is one, and the notice then follows the EN/DE toggle with no extra page, no extra
  request and no leaving the game. A second sheet `#privacy` reuses the `.settings` CSS class and
  the existing open/close rules.
- **Navigation:** the link switches the open sheet from `settings` to `privacy`; the notice has a
  back button (to ⚙) and a close button. Backdrop click and Escape close it, as for every sheet.
- **Wording** reuses Tschau Sepp's notice, cut to what Barrel Blast does: Umami, self-hosted, server
  in Germany, no cookies, no personal data, IP not stored, page views only, blocked script changes
  nothing. Two true facts specific to this game are added: Do Not Track is honoured, and the game
  loads its code libraries from public CDNs (jsDelivr for three.js, esm.sh for the physics engine),
  which see the IP address like any web server. Choices (language, hidden weapons, tried items)
  stay in the browser's local storage and are not sent anywhere.
- Strings in `ui/strings.js` (`key: [en, de]`), German in Swiss spelling, glossary words (no
  martial words; the panel's "weapons" exception is not needed here, the notice does not mention them).

## Design

```
⚙ settings sheet                         privacy sheet (#privacy, class "settings")
  … weapon checkboxes …                    ‹  Privacy                       ✕
  ────────────────────      click          Umami paragraph (Germany, no cookies, IP not stored)
  Privacy  (link button)  ───────────►     Local storage paragraph
                                           CDN paragraph
                                           ‹ → back to ⚙      ✕ / Esc / backdrop → closed
```

`ui/sheet.js`: new event `open-privacy` → `'privacy'`. The close events already return `null` for
any state; `open-settings` from `privacy` returns `'settings'` (the back button). `applySheet` in
`index.html` toggles `#privacy` like the other three sheets. Text is static markup with
`data-i18n`, so `applyI18n` relabels it on `gg-langchange` and no `relabel()` code is needed.

### Strings

| Key | EN | DE |
|---|---|---|
| `privacy.link` | Privacy | Datenschutz |
| `privacy.title` | Privacy | Datenschutz |
| `privacy.aria` | Privacy notice | Datenschutzhinweis |
| `privacy.back` | Back to settings | Zurück zu den Einstellungen |
| `privacy.stats` | This game counts visits with Umami, a statistics tool hosted by us on a server in Germany (stats.freaxnx01.ch). It sets no cookies and stores no personal data. The IP address is not stored; it is only used for a moment to look up country and region. Only page views are counted, no game events, names or entries. If the browser sends Do Not Track or an ad blocker stops the script, nothing is counted and the game runs the same. | Dieses Spiel zählt Besuche mit Umami, einem Statistik-Werkzeug auf einem eigenen Server in Deutschland (stats.freaxnx01.ch). Es werden keine Cookies gesetzt und keine personenbezogenen Daten gespeichert. Die IP-Adresse wird nicht gespeichert, sondern nur kurz für die Bestimmung von Land und Region verwendet. Gezählt werden nur Seitenaufrufe, keine Spielereignisse, Namen oder Eingaben. Sendet der Browser Do Not Track oder blockiert ein Adblocker das Skript, wird nichts gezählt und das Spiel läuft unverändert. |
| `privacy.local` | Your choices (language, hidden weapons, items already tried) stay in this browser's local storage. They are not sent anywhere. | Die Einstellungen (Sprache, ausgeblendete Waffen, schon probierte Objekte) bleiben im lokalen Speicher dieses Browsers. Sie werden nirgends hin gesendet. |
| `privacy.cdn` | The code libraries (three.js, physics engine) are loaded from the public servers jsDelivr and esm.sh. Like any web server, they see the IP address of the request. | Die Code-Bibliotheken (three.js, Physik-Engine) werden von den öffentlichen Servern jsDelivr und esm.sh geladen. Wie jeder Webserver sehen diese die IP-Adresse der Anfrage. |

## Testing

- `test/sheet.test.mjs`: `open-privacy` opens, close events close it, `open-settings` goes back.
- `test/strings-markup.test.mjs`: the link is inside `#settings` and not inside `#game-nav`; the
  `#privacy` panel has a dialog role and both buttons; the EN text names **Umami** and **Germany**,
  the DE text **Umami** and **Deutschland**; the tracker snippet is unchanged (the notice must stay
  true: `data-domains`, `data-exclude-search`, `data-exclude-hash`, `data-do-not-track`, and no
  `umami.track` call anywhere in `index.html`). Existing tests already check every `data-i18n` key
  is in the table and both locales have the same keys.
- Headless check at 1280×720 and 390×844: open ⚙, click the link, notice visible in DE and EN,
  `#game-nav` link count unchanged, back and close and Escape work.

## Follow-ups (not in this issue)

- **Multiplayer (#122, phase 3/4, not shipped).** Online play will connect through the signaling
  relay (`relay.freaxnx01.ch`, VPS in Germany) and use Google STUN servers for the peer-to-peer
  connection. When that ships, the notice gets a fourth paragraph (`privacy.online`) naming both,
  and says that the game-to-game data goes directly between the two devices. This issue does not
  add it, because it would describe something that does not exist.
- If custom Umami events are ever added, `privacy.stats` ("only page views") must change with them.
