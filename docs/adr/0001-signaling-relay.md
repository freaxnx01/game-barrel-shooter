# ADR 0001 — Room codes via the shared signaling relay

Date: 2026-12-03 · Status: accepted

## Context
The online contest (#122) connects two devices with WebRTC. Without help, joining means swapping
two long offer/answer codes by hand. game-rhyflitzer solved the same problem with its own small
signaling relay (its ADR 0001, `docs/adr/0001-own-signaling-relay.md`, protocol
`docs/relay-protocol.md`; server repo `freaxnx01/p2p-relay`, live at `wss://relay.freaxnx01.ch/`).
game-tschau-sepp already uses the same relay (its ADR 0001).

## Decision
Barrel Blast uses the same relay, as the documented exception to the browser-game stack's
"no signaling server" rule, on the same terms as Rhyflitzer and Tschau Sepp:
- the relay carries only the offer/answer codes; game traffic stays peer-to-peer (WebRTC data channels);
- the manual exchange stays, always visible as „Ohne Server verbinden" / "Connect without server";
  nothing switches automatically;
- game key `barrel-shooter`, room prefix `BBL` (`BBL-4827`); the relay needs no change, it accepts any
  game key and prefix of the right shape;
- the host opens the room with `create(1)`: exactly one guest, a third device gets `full` from the relay;
- `net/relayclient.js` (f914df8), `net/netlink.js` (211eab2) and `net/netnames.js` (116e72f) are verbatim
  copies of Rhyflitzer's files at those commits. `net/netcodec.js` is Barrel Blast's own codec
  (`B1H.` / `B1G.` codes, the contest messages).

## Consequences
A relay outage only removes the shortcut; the manual route keeps working. Fixes to the copied files
are made in game-rhyflitzer and copied over unchanged. Everything the relay or the other device
delivers is untrusted and goes through `decodeCode`, `parseMessage` or `isJpegFrame` first.
