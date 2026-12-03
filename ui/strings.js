// UI strings for Barrel Blast in English and German (#113). Pure: no DOM, no THREE.
// Each key holds [en, de]; STRINGS is derived, so both locales always have the same keys.
// Add a string: one line in PAIRS, then data-i18n / data-i18n-title / data-i18n-aria in the
// markup, or tr('key') in index.html plus a call in relabel(). German: Swiss spelling (ss), umlauts.
// i18n.js (canonical, verbatim) owns window.GG_LANG and the gg-langchange event.
// Spec: docs/superpowers/specs/2026-12-02-issue-113-i18n-design.md

const PAIRS = {
  // HUD
  'hud.barrelsDown': ['Barrels down', 'Fässer umgefallen'],
  'hud.cardsDown': ['Cards down', 'Karten umgefallen'],
  'hud.pinsDown': ['Pins down', 'Kegel umgefallen'],
  'hud.conesDown': ['Cones down', 'Pylonen umgefallen'],
  'hud.tyresDown': ['Tyres down', 'Reifen umgefallen'],
  'hud.dominoesDown': ['Dominoes down', 'Dominosteine umgefallen'],
  'hud.blocksDown': ['Blocks down', 'Blöcke umgefallen'],
  'hud.piecesDown': ['Pieces down', 'Teile umgefallen'],
  'hud.blocksPulled': ['Blocks pulled', 'Klötze gezogen'],
  'hud.towerFell': ['Tower fell! {n} blocks pulled', 'Turm umgefallen! {n} Klötze gezogen'],
  'hud.shots': ['Shots: {n}', 'Schüsse: {n}'],
  // badges (#120)
  'badge.new': ['NEW', 'NEU'],
  // weapon and target groups
  'group.balls': ['Balls', 'Bälle'],
  'group.explosives': ['Explosives', 'Sprengstoff'],
  'group.heavy': ['Heavy & melee', 'Schwer & Nahkampf'],
  'group.launchers': ['Launchers', 'Werfer'],
  'group.powers': ['Powers', 'Kräfte'],
  'group.stacks': ['Stacks', 'Stapel'],
  'group.stone': ['Stone', 'Stein'],
  'group.towers': ['Towers', 'Türme'],
  'group.frames': ['Frames', 'Gerüste'],
  'group.bridges': ['Bridges', 'Brücken'],
  // weapons: weapon.<data-type>
  'weapon.basketball': ['Basketball', 'Basketball'],
  'weapon.soccerball': ['Soccerball', 'Fussball'],
  'weapon.tennisball': ['Tennis', 'Tennisball'],
  'weapon.bowlingball': ['Bowling', 'Bowlingkugel'],
  'weapon.cannonball': ['Cannonball', 'Kanonenkugel'],
  'weapon.medball': ['Medicine ball', 'Medizinball'],
  'weapon.football': ['Football', 'American Football'],
  'weapon.bomb': ['Bomb', 'Bombe'],
  'weapon.grenade': ['Grenade', 'Granate'],
  'weapon.paintball': ['Paintball', 'Paintball'],
  'weapon.dynamite': ['Dynamite', 'Dynamit'],
  'weapon.remotecharge': ['Remote charge', 'Funkladung'],
  'weapon.cutcharge': ['Cutting charge', 'Schneidladung'],
  'weapon.timedcharge': ['Timed charge', 'Zeitzünder'],
  'weapon.wrecking': ['Wrecking ball', 'Abrissbirne'],
  'weapon.hammer': ['Hammer', 'Hammer'],
  'weapon.spear': ['Spear', 'Speer'],
  'weapon.tire': ['Tractor tire', 'Traktorreifen'],
  'weapon.anchor': ['Ship anchor', 'Schiffsanker'],
  'weapon.crt': ['Tube monitor', 'Röhrenmonitor'],
  'weapon.catapult': ['Catapult', 'Katapult'],
  'weapon.slingshot': ['Slingshot', 'Steinschleuder'],
  'weapon.f16': ['F-16', 'F-16'],
  'weapon.harpoon': ['Harpoon', 'Harpune'],
  'weapon.net': ['Heavy net', 'Schweres Netz'],
  'weapon.lightning': ['Lightning', 'Blitz'],
  'weapon.hurricane': ['Hurricane', 'Wirbelsturm'],
  'weapon.magneto': ['Magneto', 'Magneto'],
  'weapon.laser': ['Laser', 'Laser'],
  'weapon.disruptor': ['Disruptor', 'Disruptor'],
  'weapon.sniper': ['Sniper lens', 'Zielfernrohr'],
  // targets: target.<data-mode>
  'target.barrels': ['Barrels', 'Fässer'],
  'target.woodbarrels': ['Wooden Barrels', 'Holzfässer'],
  'target.cards': ['Cards', 'Kartenhaus'],
  'target.bowling': ['Bowling', 'Kegeln'],
  'target.cones': ['Cones', 'Pylonen'],
  'target.tyres': ['Tyre Wall', 'Reifenmauer'],
  'target.domino': ['Domino', 'Domino'],
  'target.towerbridge': ['Tower Bridge', 'Tower Bridge'],
  'target.goldengate': ['Golden Gate', 'Golden Gate'],
  'target.fortress': ['Fortress', 'Festung'],
  'target.colosseum': ['Colosseum', 'Kolosseum'],
  'target.pyramid': ['Pyramid', 'Pyramide'],
  'target.gate': ['Gate', 'Tor'],
  'target.towergate': ['Tower Gate', 'Turmtor'],
  'target.archgate': ['Arch Gate', 'Bogentor'],
  'target.doublegate': ['Double Gate', 'Doppeltor'],
  'target.castlegate': ['Castle Gate', 'Burgtor'],
  'target.castlegatesmall': ['Small Castle Gate', 'Kleines Burgtor'],
  'target.cylinder': ['Cylinder', 'Zylinder'],
  'target.octagon': ['Octagon', 'Achteck'],
  'target.poletower': ['Pole Tower', 'Stangenturm'],
  'target.brickbox': ['Brick Box', 'Backsteinkasten'],
  'target.bricktower': ['Brick Tower', 'Backsteinturm'],
  'target.jenga': ['Jenga', 'Jenga'],
  'target.chimney': ['Chimney', 'Kamin'],
  'target.demolition': ['Demolition Tower', 'Abbruchturm'],
  'target.demolitionwide': ['Demolition Block', 'Abbruchblock'],
  'target.spiral': ['Spiral Stair', 'Wendeltreppe'],
  'target.spiraltower': ['Spiral Tower', 'Spiralturm'],
  'target.frametower': ['Frame Tower', 'Gerüstturm'],
  'target.frameblock': ['Frame Block', 'Gerüstblock'],
  'target.framehigh': ['Frame High-rise', 'Gerüst-Hochhaus'],
  'target.framehall': ['Frame Hall', 'Gerüsthalle'],
  'target.crosses': ['Crosses', 'Kreuze'],
  'target.eiffel': ['Eiffel', 'Eiffelturm'],
  // hints
  'hint.desk': ['Aim with mouse, click to fire · 🎯 and 💥 (top left) pick target and weapon, the keys still work · 🎲 (top left) = random mode: random target and weapon, the next pair when 80 % is down · Right-drag, arrow keys or the pad bottom-right to orbit · Scroll or +/− to zoom · Hold Shift = earthquake · Harpoon and heavy net — hold Space (or Pull) to reel the catch in, O (or Cut) to let it go · Jenga: hold the mouse on a block to push it out · P again changes the paint colour · K (or Boom) detonates remote and cutting charges · R to reset · ⚔ (top bar) = duel: two players, the same target and weapon, 5–10 combinations',
    'Mit der Maus zielen, klicken zum Schiessen · 🎯 und 💥 (oben links) wählen Ziel und Waffe, die Tasten gehen weiterhin · 🎲 (oben links) = Zufallsmodus: zufälliges Ziel und zufällige Waffe, das nächste Paar bei 80 % unten · Rechts ziehen, Pfeiltasten oder das Steuerkreuz unten rechts drehen die Kamera · Mausrad oder +/− zoomt · Shift halten = Erdbeben · Harpune und schweres Netz: Leertaste (oder Ziehen) halten holt den Fang ein, O (oder Kappen) lässt ihn los · Jenga: Maus auf einem Klotz halten schiebt ihn heraus · P nochmals wechselt die Farbe · K (oder Zünden) sprengt Funk- und Schneidladungen · R = Neustart · ⚔ (oben) = Duell: zwei Spieler, gleiches Ziel und gleiche Waffe, 5–10 Kombinationen'],
  'hint.touch': ['Tap and hold to charge, let go to fire · Two fingers: drag to orbit, pinch to zoom · 🎲 picks a random target and weapon, the next pair comes at 80 % down · Hold Quake to shake the ground · Harpoon and net: hold Pull to reel the catch in, Cut lets it go · Boom detonates remote and cutting charges · Jenga: hold a block to push it out · ⚔ starts a duel for two',
    'Tippen und halten zum Aufladen, loslassen zum Schiessen · Zwei Finger: ziehen dreht die Kamera, spreizen zoomt · 🎲 wählt zufällig Ziel und Waffe, das nächste Paar kommt bei 80 % unten · Beben halten lässt den Boden wackeln · Harpune und Netz: Ziehen halten holt den Fang ein, Kappen lässt ihn los · Zünden sprengt Funk- und Schneidladungen · Jenga: einen Klotz halten schiebt ihn heraus · ⚔ startet ein Duell zu zweit'],
  'hint.ios': ['Play as an app: Share ⬆ → Add to Home Screen', 'Als App spielen: Teilen ⬆ → Zum Home-Bildschirm'],
  'hint.reload': ['⟳ Reload', '⟳ Neu laden'],
  'ios.dismiss': ['Dismiss the home-screen tip', 'Home-Bildschirm-Tipp schliessen'],
  // buttons and bars
  'btn.reset': ['Reset', 'Neustart'],
  'btn.autoplay': ['▶ Auto-Play', '▶ Autopilot'],
  'mob.help': ['Controls', 'Steuerung'],
  'jenga.shoot': ['🔫 Shoot', '🔫 Schiessen'],
  'jenga.push': ['✋ Push', '✋ Schieben'],
  'act.quake': ['Quake', 'Beben'],
  'act.pull': ['Pull', 'Ziehen'],
  'act.cut': ['Cut', 'Kappen'],
  'act.boom': ['Boom', 'Zünden'],
  'act.boomN': ['Boom {n}', 'Zünden {n}'],
  'act.quakeTitle': ['Hold for an earthquake', 'Halten für ein Erdbeben'],
  'act.pullTitle': ['Hold to reel the harpoon or net in (Space)', 'Halten, um Harpune oder Netz einzuholen (Leertaste)'],
  'act.cutTitle': ['Cut the rope (O)', 'Seil kappen (O)'],
  'act.boomTitle': ['Detonate all remote and cutting charges (K)', 'Alle Funk- und Schneidladungen zünden (K)'],
  'act.boomMoreTitle': ['Detonate a single charge', 'Eine einzelne Ladung zünden'],
  'act.detonateN': ['Detonate charge {n}', 'Ladung {n} zünden'],
  'cam.pad': ['Camera', 'Kamera'],
  'cam.zoomIn': ['Zoom in', 'Hineinzoomen'],
  'cam.zoomOut': ['Zoom out', 'Herauszoomen'],
  'cam.up': ['Camera up (↑)', 'Kamera hoch (↑)'],
  'cam.left': ['Turn left (←)', 'Nach links drehen (←)'],
  'cam.right': ['Turn right (→)', 'Nach rechts drehen (→)'],
  'cam.down': ['Camera down (↓)', 'Kamera runter (↓)'],
  // video recording
  'rec.title': ['Record a video (key §)', 'Video aufnehmen (Taste §)'],
  'rec.aria': ['Record a video', 'Video aufnehmen'],
  'rec.stopTitle': ['Stop and save the video (key §)', 'Aufnahme beenden und speichern (Taste §)'],
  'rec.stopAria': ['Stop and save the video', 'Aufnahme beenden und speichern'],
  'rec.unsupported': ['Video recording is not supported in this browser', 'Videoaufnahme wird in diesem Browser nicht unterstützt'],
  'rec.failed': ['Recording failed', 'Aufnahme fehlgeschlagen'],
  'rec.started': ['Recording started', 'Aufnahme läuft'],
  'rec.saved': ['Video saved', 'Video gespeichert'],
  'rec.savedCapped': ['Video saved (stopped after 10 minutes)', 'Video gespeichert (nach 10 Minuten gestoppt)'],
  // paint colours: paint.<lowercase PAINT_COLORS name>
  'paint.dotTitle': ['Paint colour: {color}, click to change', 'Farbe: {color}, klicken zum Wechseln'],
  'paint.randomSwatch': ['Random: every shot a different colour', 'Zufall: jeder Schuss eine andere Farbe'],
  'paint.random': ['Random', 'Zufall'],
  'paint.red': ['Red', 'Rot'],
  'paint.orange': ['Orange', 'Orange'],
  'paint.yellow': ['Yellow', 'Gelb'],
  'paint.green': ['Green', 'Grün'],
  'paint.blue': ['Blue', 'Blau'],
  'paint.purple': ['Purple', 'Violett'],
  'paint.pink': ['Pink', 'Pink'],
  // #game-nav
  'nav.aria': ['Game navigation', 'Spielnavigation'],
  'nav.reload': ['Reload', 'Neu laden'],
  'nav.version': ['Version', 'Version'],
  'nav.more': ['More Games…', 'Mehr Spiele…'],
  'nav.source': ['Source', 'Quellcode'],
  'nav.feedback': ['Feedback', 'Feedback'],
  // errors
  'err.physics': ['The physics engine could not be loaded. Check your connection and reload the page.', 'Die Physik-Engine konnte nicht geladen werden. Verbindung prüfen und Seite neu laden.'],
  // settings (#114)
  'settings.aria': ['Settings', 'Einstellungen'],
  'settings.title': ['Settings', 'Einstellungen'],
  'settings.weapons': ['Weapons shown in the 💥 list', 'Angezeigte Waffen in der 💥-Liste'],
  'settings.close': ['Close', 'Schliessen'],
  'settings.lastOne': ['At least one weapon must stay shown', 'Mindestens eine Waffe muss angezeigt bleiben'],
  // random mode (#115)
  'random.title': ['Random mode: a random target and weapon, the next pair when 80 % is down', 'Zufallsmodus: zufälliges Ziel und zufällige Waffe, das nächste Paar, wenn 80 % unten sind'],
  'random.aria': ['Random target and weapon', 'Zufälliges Ziel und Waffe'],
  'random.destroyed': ['💥 Destroyed!', '💥 Zerstört!'],
  // duel (#122)
  'duel.btn': ['Duel: two players, the same target and weapon', 'Duell: zwei Spieler, gleiches Ziel und gleiche Waffe'],
  'duel.title': ['⚔ Duel', '⚔ Duell'],
  'duel.local': ['Same device', 'Gleiches Gerät'],
  'duel.online': ['Online', 'Online'],
  'duel.player': ['Player {n}', 'Spieler {n}'],
  'duel.scoring': ['Scoring', 'Wertung'],
  'duel.scoring.shots': ['Fewest shots', 'Wenigste Schüsse'],
  'duel.scoring.clock': ['Against the clock', 'Gegen die Zeit'],
  'duel.combos': ['Combinations', 'Kombinationen'],
  'duel.count': ['Count', 'Anzahl'],
  'duel.random': ['Random', 'Zufall'],
  'duel.tpl.warmup': ['Stacks warm-up', 'Stapel zum Aufwärmen'],
  'duel.tpl.stone': ['Stone and gates', 'Stein und Tore'],
  'duel.tpl.demolition': ['Demolition', 'Abbruch'],
  'duel.tpl.frames': ['Frames and towers', 'Gerüste und Türme'],
  'duel.tpl.bridges': ['Bridges', 'Brücken'],
  'duel.start': ['Start duel', 'Duell starten'],
  'duel.back': ['‹ Back', '‹ Zurück'],
  'duel.combo': ['⚔ {k}/{n}', '⚔ {k}/{n}'],
  'duel.yourTurn': ['{name}, your turn', '{name}, Du bist dran'],
  'duel.next': ['{name} is next', '{name} ist als Nächstes dran'],
  'duel.go': ['Go!', 'Los!'],
  'duel.hud': ['🎯 {down}/{total} · 💥 {shots} · ⏱ {time}', '🎯 {down}/{total} · 💥 {shots} · ⏱ {time}'],
  'duel.destroyed': ['✔ Destroyed · {shots} shots · {time} s', '✔ Zerstört · {shots} Schüsse · {time} s'],
  'duel.notDestroyed': ['✗ {pct} % down · {shots} shots', '✗ {pct} % unten · {shots} Schüsse'],
  'duel.leave': ['Leave the duel?', 'Duell verlassen?'],
  'duel.leaveYes': ['Leave', 'Verlassen'],
  'duel.leaveNo': ['Stay', 'Bleiben'],
  'duel.board': ['Combination {k} / {n}', 'Kombination {k} / {n}'],
  'duel.points': ['Points', 'Punkte'],
  'duel.nextBtn': ['Next', 'Weiter'],
  'duel.nextIn': ['Next in {s} s', 'Weiter in {s} s'],
  'duel.wins': ['🏆 {name} wins!', '🏆 {name} gewinnt!'],
  'duel.draw': ['Draw!', 'Unentschieden!'],
  'duel.totals': ['Shots · time', 'Schüsse · Zeit'],
  'duel.rematch': ['Rematch', 'Revanche'],
  'duel.cellShots': ['✔ {shots}', '✔ {shots}'],
  'duel.cellTime': ['✔ {time} s', '✔ {time} s'],
  'duel.cellMiss': ['✗ {pct} %', '✗ {pct} %'],
  'hint.duel.desk': ['⚔ (top bar) = duel: two players, the same target and weapon, 5–10 combinations', '⚔ (oben) = Duell: zwei Spieler, gleiches Ziel und gleiche Waffe, 5–10 Kombinationen'],
  'hint.duel.touch': ['⚔ starts a duel for two', '⚔ startet ein Duell zu zweit'],
};

export const LANGS = ['en', 'de'];
export const STRINGS = Object.fromEntries(LANGS.map((lang, i) =>
  [lang, Object.fromEntries(Object.entries(PAIRS).map(([key, texts]) => [key, texts[i]]))]));

// lang's text, else English, else the key itself; {name} placeholders filled from vars
export function translate(lang, key, vars) {
  const raw = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

export function t(key, vars) {
  return translate(globalThis.GG_LANG, key, vars);
}

// markup attribute → what it sets (null = textContent)
export const I18N_ATTRS = [['data-i18n', null], ['data-i18n-title', 'title'], ['data-i18n-aria', 'aria-label']];

export function applyI18n(root, lang) {
  for (const [attr, target] of I18N_ATTRS) {
    for (const el of root.querySelectorAll(`[${attr}]`)) {
      const text = translate(lang, el.getAttribute(attr));
      if (target) el.setAttribute(target, text); else el.textContent = text;
    }
  }
}

// the HUD counter label per target mode; modes not listed count "Blocks down"
const COUNTER_KEYS = {
  barrels: 'hud.barrelsDown', woodbarrels: 'hud.barrelsDown', cards: 'hud.cardsDown', bowling: 'hud.pinsDown',
  cones: 'hud.conesDown', tyres: 'hud.tyresDown', domino: 'hud.dominoesDown', jenga: 'hud.blocksPulled',
  towerbridge: 'hud.piecesDown', goldengate: 'hud.piecesDown',
};
export function counterKey(mode) {
  return COUNTER_KEYS[mode] ?? 'hud.blocksDown';
}

export function paintKey(colourName) {
  return 'paint.' + colourName.toLowerCase();
}