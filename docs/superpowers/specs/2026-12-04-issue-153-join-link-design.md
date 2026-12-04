# Invite link for the room code (#153)

## Intent

Online contest (#122): the host's **Copy** button next to the room code copies a **direct link**
instead of the bare code `BBL-1234`. The other player opens the link and lands in 🏆 → Online with a
suggested name and the room filled in; one tap on **Join** connects. Tester feedback 2026-12-03 #01
(`docs/ai-notes/feedback/2026-12-03-mp-online.md`).

## One PR with #154 and #155

#153, #154 and #155 touch the same online code in `index.html`. They ship in **one PR, in the order
153 → 154 → 155**, each issue with its own commits, so a run cut short can be resumed at the next
plan. This spec only touches the connect dialog (before the lobby); #154 changes the board, #155 the
frames. The README row and its source line in the #122 spec are edited by #153 first and by #155 later
(see "Docs text").

## Today (evidence)

- The room-code Copy copies only the code: `index.html:6185`
  `netCopy(ONLINE.room || '', e.currentTarget)`; its label is `net.copy` ("Copy", `index.html:540`).
- The invite link exists only for the codes by hand: `index.html:6187`
  `joinLinkFor(location.origin, location.pathname, byId('duel-net-code').value)`, label `net.copyLink`.
- `joinLinkFor(origin, pathname, code)` builds `origin + pathname + '#join=' + encodeURIComponent(code)`;
  `readJoinHash(hash)` returns the decoded text or `null` (`net/netcodec.js`, end of file). Neither
  judges the code.
- On load, `index.html:6209-6216` reads `#join=`, removes the fragment with `history.replaceState`,
  opens 🏆 → Online → the guest's manual box with the code filled in. **Nothing connects before the
  click** ("Make my answer").
- The link is built from `location.origin + location.pathname`, so `?dev=1` and `?netice=none` never
  travel with it (test `indexHtml_OnlineTab_ReleasedNoDevGate`, `test/duel.test.mjs:272-276`).
- `normalizeRoom(text, 'BBL')` (`net/relayclient.js:39`, verbatim, unchanged) turns `bbl 1234`,
  `BBL-1234`, `1234` into `BBL-1234`, and returns `null` for anything else, including every manual code
  (`B1H.<base64url>`).
- A guest joins a room via `netGuestRoom()` (`index.html:5581`: takes and locks the name, role `G`,
  shows the room field) and `netGuestJoin()` (`index.html:5594`).

## Design

### Link format: the existing `#join=` fragment, now also for room codes

```
https://barrel-shooter.freax.games/#join=BBL-1234
```

- Built with the existing `joinLinkFor(location.origin, location.pathname, ONLINE.room)`. No query
  string, so no `?dev=1`.
- One fragment for both kinds of code. On load the text from `readJoinHash` is first tried as a room
  code with `normalizeRoom(text, RELAY_PREFIX)`:
  - a room code → **room link flow** (below);
  - anything else → the manual-code flow exactly as today (manual box, code filled in).
- No `net/netcodec.js` change: the round trip already works for `BBL-1234` (no characters to escape).
  A node test pins it.

### Host: Copy copies the link

- `duel-net-roomcopy` copies `joinLinkFor(location.origin, location.pathname, ONLINE.room)`.
- Its label becomes `net.copyLink` ("Copy invite link" / "Einladungslink kopieren"), so the player
  knows what is in the clipboard. The code itself stays on screen, to read out loud.
- `net.roomLabel` says both ways: "Room code: tell it to the other player or send the link".
- The ✔ feedback of `netCopy` stays.

### Share button on phones (cheap nice-to-have)

- A second button `duel-net-roomshare` ("Share" / "Teilen") next to Copy, shown only when
  `navigator.share` exists **and** `matchMedia('(pointer: coarse)').matches` (a phone or tablet). Desktop
  Chrome also has `navigator.share`, but there Copy is what people expect, so it stays hidden there.
- Click → `navigator.share({ title: document.title, text: tr('net.shareText', { code }), url })`. A
  rejected promise (the player closed the sheet) is ignored.

### Guest: the link opens the room, one tap joins

`netGuestLinked(room)`, called after `openDuelDialog(); showDuelTab(true);` (which suggests a funny name):

- role `G`, the Create/Join buttons hidden, the room box with the field **filled in** (`room`) and
  **Join** visible, "Connect without server" visible, focus on Join.
- The name stays **editable** (and 🎲 works) until Join: `netGuestJoin()` now starts with
  `if (!byId('duel-net-name').disabled) netTakeName();`, the same guard `netGuestAnswer()` uses.
- Join → the existing relay flow (`netRelayOpen(netGuestRelay).join(room)`). Errors stay the existing
  ones: an ended or unknown room → `net.noRoom`, full → `net.full`, relay down → `net.relayDown`.
- **Nothing connects before the tap**, as for the manual link: opening a link does not contact the
  relay (privacy notice: servers are contacted only when you play online).

### The link while the game is already open

A `hashchange` listener runs the same handler, so pasting the link into a tab that already shows the
game works too. It does nothing while a contest, online Jenga or a connection is running
(`inDuel() || JG.active || ONLINE.role`); the fragment is removed either way.

### Both game kinds

The link only gets the guest into the room. The lobby (`openLobby`) is the same for 🏆 Contest and
🧱 Jenga (#141): the host picks the game there after the guest is in. Nothing kind-specific here.

## Strings (`ui/strings.js`, `[en, de]`)

| Key | en | de |
|---|---|---|
| `net.roomLabel` (changed) | Room code: tell it to the other player or send the link | Raumcode: sag ihn Deinem Mitspieler oder schick den Link |
| `net.share` (new) | Share | Teilen |
| `net.shareText` (new) | Join my Barrel Blast contest, room {code} | Mach mit bei meinem Wettkampf in Barrel Blast, Raum {code} |

`net.copyLink` is reused for the room-code button. Glossary: "other player / Mitspieler", "contest /
Wettkampf"; no martial words (`test/glossary.test.mjs` checks).

## Docs text

- README, Contest row, and the identical text in `docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md`
  ("Docs text", the `append` line read by `docs_Phase4_ReadmeRowSectionAndChangelogFromSpec`): replace
  `gives a room code (BBL-1234) to type on the other device;` with
  `gives a room code (BBL-1234) to type on the other device, or an invite link that opens it there;`.
  Both files change in the same commit, or the test fails.
- CHANGELOG `[Unreleased]` → `### Changed`:
  `- Online contest: Copy next to the room code copies an invite link; opened on the other device it goes straight to 🏆 → Online with the room filled in, one tap on Join connects; on a phone a Share button sends it (#153)`

## Testing

- `test/netcodec.test.mjs`: `joinLink_RoomCode_RoundTripAndNormalizes` (the link of `BBL-1234` reads back
  as `BBL-1234`, `normalizeRoom` keeps it; a manual code `B1H.abc` normalizes to `null`).
- `test/duel.test.mjs` (source asserts, like the existing ones): the room Copy handler uses `joinLinkFor`
  with `ONLINE.room`; the hash handler tries `normalizeRoom(linked, RELAY_PREFIX)` before
  `netGuestManual()`; `netGuestJoin` takes the name when it is still editable; the share button only when
  `navigator.share` and a coarse pointer; the link never uses `location.search` or `location.href`.
- Live check (plan Task 3): two Playwright contexts against the real relay `wss://relay.freaxnx01.ch/`.

## Out of scope

- A QR code of the link.
- Auto-join without the tap.
- Changes to the relay or to `net/relayclient.js`, `net/netlink.js`, `net/netnames.js` (verbatim copies).

## Assumptions

- **A1 [high]** Reuse `#join=` for room codes instead of a new `#room=` fragment. One handler, one helper,
  links of the codes by hand keep working. Rejected: `#room=BBL-1234` (a second parser and test for the
  same job). Evidence: `net/netcodec.js` `joinLinkFor`/`readJoinHash`; `net/relayclient.js:39`
  `normalizeRoom` rejects every `B1H.` code.
- **A2 [high]** The link fills in the room but **does not connect by itself**; one tap on Join does.
  Rejected: auto-join on load (contacts the relay before the player chose to play online, and the
  player could not change the suggested name). Evidence: `index.html:6209` comment "nothing connects
  before the click"; privacy text `index.html:664` "contacted only when you play online".
- **A3 [med]** The Copy button's label changes to "Copy invite link"; there is no second button for the
  bare code (it stays readable on screen). Rejected: keep "Copy" and copy a link silently (surprising),
  or two copy buttons (crowded on a phone). Evidence: `index.html:540`, `index.html:552`.
- **A4 [med]** Share shows only on a coarse pointer with `navigator.share`. Rejected: Share wherever
  `navigator.share` exists (desktop Chrome would open the OS sheet for a link most people want to paste).
- **A5 [med]** A `hashchange` listener also handles a link pasted into an already open game tab, but
  only while nothing online runs. Rejected: load-only (today's manual link; pasting into the open tab
  silently does nothing).
- **A6 [high]** The link is built from `location.origin + location.pathname`, never `location.href`, so
  `?dev=1` and `?netice=none` stay home. Evidence: `test/duel.test.mjs:275`.
- **A7 [low]** The relay accepts WebSocket connections from `http://localhost` for the live check (the
  relay protocol names no origin rule, `game-rhyflitzer/docs/relay-protocol.md`). If it does not, the
  live check records it and the link step is repeated on `barrel-shooter.freax.games` after the merge.
