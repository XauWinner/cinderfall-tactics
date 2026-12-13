// The battle log: a running, colour-coded account of every swing, miss and miracle —
// including WHY a shot missed ("MISS — forest cover +20%"), because feedback that names
// its cause is what turns a dice roll into a lesson.

const MAX_LINES = 60;

export function logBattle(state, text, kind = 'info') {
  state.log.push({ text, kind, turn: state.turn });
  if (state.log.length > MAX_LINES) state.log.splice(0, state.log.length - MAX_LINES);
}

export const LOG_COLORS = {
  info: '#d8cbb0',
  hero: '#8fe3f2',
  enemy: '#ffb08a',
  miss: '#ffd94d',
  kill: '#ff8a7a',
  heal: '#8ff2b0',
  system: '#c9a8ff',
  objective: '#ffc94d',
};

/** The last `count` log lines, newest last, for the panel renderer. */
export function recentLog(state, count = 6) {
  return state.log.slice(-count);
}
