// Ember Clash — the DOM overlay: health bars, timer, banners, title screen.
// All text lives here, in real DOM, because the headless browser the maker
// screenshots with renders DOM text crisply while its canvas fillText comes
// out as noise. The canvas (render.js) draws only the arena and fighters.

import { METER_MAX } from './config.js';

export function createUI() {
  const el = (id) => document.getElementById(id);
  const shownHp = { p1: 100, p2: 100 };

  const ui = {
    root: el('ui'),
    hud: el('hud'),
    title: el('title'),
    banner: el('banner'),
    bannerMain: el('banner-main'),
    bannerSub: el('banner-sub'),
    paused: el('paused'),
    matchEnd: el('matchend'),
    matchEndTitle: el('matchend-title'),
    matchEndSub: el('matchend-sub'),
    matchEndScore: el('matchend-score'),
    hp1: el('hp1-fill'),
    hp1Ghost: el('hp1-ghost'),
    hp2: el('hp2-fill'),
    hp2Ghost: el('hp2-ghost'),
    meter1: el('meter1-fill'),
    meter1Label: el('meter1-label'),
    meter2: el('meter2-fill'),
    meter2Label: el('meter2-label'),
    timer: el('timer'),
    roundLabel: el('round-label'),
    pips1: [el('pip1-0'), el('pip1-1')],
    pips2: [el('pip2-0'), el('pip2-1')],
  };

  function setBar(node, pct) {
    node.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
  }

  function setPips(pips, wins) {
    pips.forEach((pip, i) => pip.classList.toggle('won', i < wins));
  }

  function showBanner(main, sub = '') {
    ui.bannerMain.textContent = main;
    ui.bannerSub.textContent = sub;
    ui.banner.classList.add('show');
  }

  function hideBanner() {
    ui.banner.classList.remove('show');
  }

  return {
    update(match, screen, time) {
      const { p1, p2 } = match;
      const onTitle = screen === 'title';
      ui.title.classList.toggle('show', onTitle);
      ui.hud.classList.toggle('show', !onTitle);
      ui.paused.classList.toggle('show', screen === 'paused');
      ui.matchEnd.classList.toggle('show', match.phase === 'matchEnd' && !onTitle);

      // Health bars: the white ghost drains slowly behind the red fill.
      shownHp.p1 += (p1.hp - shownHp.p1) * 0.06;
      shownHp.p2 += (p2.hp - shownHp.p2) * 0.06;
      if (Math.abs(p1.hp - shownHp.p1) < 0.5) shownHp.p1 = p1.hp;
      if (Math.abs(p2.hp - shownHp.p2) < 0.5) shownHp.p2 = p2.hp;
      setBar(ui.hp1, (p1.hp / p1.def.hp) * 100);
      setBar(ui.hp1Ghost, (shownHp.p1 / p1.def.hp) * 100);
      setBar(ui.hp2, (p2.hp / p2.def.hp) * 100);
      setBar(ui.hp2Ghost, (shownHp.p2 / p2.def.hp) * 100);
      setBar(ui.meter1, (p1.meter / METER_MAX) * 100);
      setBar(ui.meter2, (p2.meter / METER_MAX) * 100);
      ui.meter1.classList.toggle('ready', p1.meter >= METER_MAX);
      ui.meter2.classList.toggle('ready', p2.meter >= METER_MAX);
      ui.meter1Label.textContent = p1.meter >= METER_MAX ? 'SPECIAL READY — H' : 'SPECIAL';
      ui.meter2Label.textContent = p2.meter >= METER_MAX ? 'SPECIAL READY — /' : 'SPECIAL';
      ui.timer.textContent = String(Math.ceil(match.timer));
      ui.timer.classList.toggle('low', match.timer <= 10);
      ui.roundLabel.textContent = `ROUND ${match.round}`;
      setPips(ui.pips1, p1.wins);
      setPips(ui.pips2, p2.wins);

      if (onTitle) {
        hideBanner();
        return;
      }
      if (match.phase === 'intro') {
        showBanner(match.banner || `ROUND ${match.round}`, 'First to 2 rounds');
      } else if (match.phase === 'fight' && match.phaseTime < 0.6) {
        showBanner('FIGHT!');
      } else if (match.phase === 'roundEnd') {
        const sub = match.roundWinner
          ? `${match.roundWinner.def.name} takes round ${match.round}`
          : 'Nobody takes the round — fight it again';
        showBanner(match.banner, sub);
      } else if (match.phase === 'matchEnd') {
        hideBanner();
        const w = match.matchWinner;
        ui.matchEndTitle.textContent = `${w.def.name} WINS!`;
        ui.matchEndTitle.style.color = w.def.accent;
        ui.matchEndSub.textContent = `${w.def.name}, ${w.def.title} — takes the Ember Crown`;
        ui.matchEndScore.textContent = `Rounds: ${p1.wins} — ${p2.wins}`;
      } else {
        hideBanner();
      }
      void time;
    },
  };
}
