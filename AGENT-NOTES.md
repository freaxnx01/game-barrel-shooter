# Agent notes

Project-specific context for agents, next to the generated CLAUDE.md.

## Words: follow the glossary

Player-facing text (UI strings in `ui/strings.js`, hints, README, CHANGELOG, issue and PR text) uses
the words in [`docs/glossary.md`](docs/glossary.md). **No martial words**: a player *throws* a *tool*
at an *object* (not "shoots a weapon"); the counter counts *tries*. The only exception is the ⚙
settings panel ("hide weapons"). Code identifiers (`weapon.<id>`, `ammoType`, `shots`) stay.

## New objects and tools: measure the pair fit (#142)

Random mode and the contest's random rounds only draw pairs from `ui/pair-fit-data.js`, which
`test/harness/pair-fit-run.py` generates from a headless measurement (never edit it by hand). A new
`data-mode` or a new `data-type` that is not in `RANDOM.excludedWeapons` fails `test/pair-fit.test.mjs`
until it is measured:

```bash
python3 test/harness/pair-fit-run.py --objects <id> --write-module   # or --tools <id>
```

Every worker runs under its own `systemd-run --user --scope -p MemoryMax=2G -p MemorySwapMax=0` cap
(the runner sets `XDG_RUNTIME_DIR`); `--max-minutes 4` lets it run in foreground slices that resume.
A light object takes a few minutes, a heavy one (Tyre Wall, Chimney, Double Gate) 20-30 min with 3
workers; a new tool about 20 min for all 36 objects. Commit `test/harness/pair-fit-results.json` and
`ui/pair-fit-data.js`. Thin objects and unfit tools get a follow-up issue in `THIN_OBJECTS` /
`UNFIT_TOOLS` of the test, never a lowered rule.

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
