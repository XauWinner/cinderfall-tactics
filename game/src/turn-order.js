// Turn order: the company acts as a squad in the player phase, then the Ashen Host answers
// in the enemy phase. The strip across the top shows every living unit in phase order —
// heroes first (cyan), then foes (ember) — with acted units dimmed and the active unit
// ringed, so "who still has to move?" is never a mystery.

export function buildTurnOrder(units) {
  const alive = units.filter((u) => !u.dead);
  const heroes = alive.filter((u) => u.side === 'hero');
  const foes = alive.filter((u) => u.side === 'enemy');
  // Boss first among foes, then by descending speed: the dangerous ones telegraph early.
  foes.sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || b.mov - a.mov);
  return [...heroes, ...foes];
}

/** Heroes who can still do something this player phase. */
export function readyHeroes(units) {
  return units.filter((u) => u.side === 'hero' && !u.dead && !u.acted);
}

/** Next ready hero after the given one, wrapping — the Tab key's cycle. */
export function nextReadyHero(units, currentId) {
  const ready = readyHeroes(units);
  if (!ready.length) return null;
  const idx = ready.findIndex((u) => u.id === currentId);
  return ready[(idx + 1) % ready.length];
}

export function phaseLabel(state) {
  if (state.phase === 'player') {
    const ready = readyHeroes(state.units).length;
    return `YOUR TURN · ${ready} hero${ready === 1 ? '' : 'es'} ready`;
  }
  if (state.phase === 'enemy') return 'ENEMY TURN — the Ashen Host moves';
  return 'RESOLVING…';
}
