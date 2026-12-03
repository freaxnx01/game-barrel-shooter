# Agent notes

Project-specific context for agents, next to the generated CLAUDE.md.

## Words: follow the glossary

Player-facing text (UI strings in `ui/strings.js`, hints, README, CHANGELOG, issue and PR text) uses
the words in [`docs/glossary.md`](docs/glossary.md). **No martial words**: a player *throws* a *tool*
at an *object* (not "shoots a weapon"); the counter counts *tries*. The only exception is the ⚙
settings panel ("hide weapons"). Code identifiers (`weapon.<id>`, `ammoType`, `shots`) stay.

## Contest relay (ADR 0001)

The online contest (#122) gets its room codes (`BBL-4827`) through the shared signaling relay
`wss://relay.freaxnx01.ch/`, the documented exception to the stack's "no signaling server" rule, see
[`docs/adr/0001-signaling-relay.md`](docs/adr/0001-signaling-relay.md).

- Do not remove the relay or `net/relayclient.js` to "fix" the stack rule, and do not replace it with
  PeerJS, Firebase or any third-party signaling. Keep "Connect without server" visible and working.
- `net/relayclient.js`, `net/netlink.js` and `net/netnames.js` are **verbatim** copies of game-rhyflitzer
  (commits in the ADR). Never edit them here: fix them in game-rhyflitzer and copy them over.
  `net/netcodec.js` is ours.
- Validate everything that comes in: codes with `decodeCode`, messages with `parseMessage`, frames with
  `isJpegFrame`. Peer text goes into the page with `textContent` only.
- Tests never contact the relay (fake sockets in node; browser tests use manual codes with `?netice=none`).
