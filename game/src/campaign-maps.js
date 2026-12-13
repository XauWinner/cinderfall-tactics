// The six-map campaign across the burning isles. Every map ends: rout the host, seize the
// beacon, survive the ashfall, or kill the Magma Warden. Terrain is the puzzle — a lava
// river with one bridge, a forest that hides archers, highlands worth climbing for.

export const CAMPAIGN_MAPS = [
  {
    name: '1 · Ashen Shore', objective: 'rout',
    objectiveText: 'ROUT — defeat every Ashen foe',
    intro: 'The company lands on a black-sand shore. Imps nest in the emberpines.',
    parTurns: 6,
    tiles: [
      '....FF....R..',
      '..F......FF..',
      '.....FF......',
      '.R....M...F..',
      '......M......',
      '..FF.....FF..',
      '....F..R.....',
      '.F......FF.R.',
      '....WWWWW....',
    ],
    heroes: [[1, 2], [1, 4], [0, 5], [1, 6], [2, 4], [0, 3]],
    enemies: [
      ['imp', 9, 2], ['imp', 10, 5], ['archer', 11, 3],
      ['imp', 8, 6], ['archer', 12, 6], ['imp', 11, 1],
    ],
  },
  {
    name: '2 · The Lava Crossing', objective: 'seize',
    objectiveText: 'SEIZE — end a hero action on the beacon ★',
    intro: 'One stone bridge over a river of lava. Push them in, or be pushed.',
    parTurns: 7,
    tiles: [
      '...FF.L..F...',
      '..F...L...R..',
      '....H.L.F....',
      '.F....L...F..',
      '......B......',
      '..R...L...H..',
      '....F.L......',
      '.H....L..FF..',
      '...F..L...*..',
    ],
    heroes: [[1, 3], [1, 5], [0, 4], [2, 6], [2, 4], [0, 6]],
    enemies: [
      ['imp', 8, 4], ['archer', 10, 2], ['imp', 9, 6],
      ['hexer', 11, 4], ['imp', 7, 3], ['archer', 12, 7], ['imp', 10, 8],
    ],
  },
  {
    name: '3 · Ashfall Watch', objective: 'survive', surviveTurns: 6,
    objectiveText: 'SURVIVE — hold the ruin for 6 turns',
    intro: 'Ash falls like snow. Hold the old watch-ruin until the signal fires.',
    parTurns: 6,
    tiles: [
      '..FF...FF....',
      '.F..RRR...F..',
      '....R.R..H...',
      '.H..RRR......',
      '.....B..WW...',
      '..FF....WW.F.',
      '....H...WW...',
      '.F....FF.....',
      '...FF....H...',
    ],
    heroes: [[5, 2], [4, 1], [6, 3], [5, 3], [5, 1], [4, 3]],
    enemies: [
      ['imp', 11, 1], ['archer', 12, 3], ['imp', 10, 6],
      ['imp', 1, 7], ['hexer', 12, 7], ['imp', 11, 4],
    ],
    reinforcements: [
      { turn: 3, type: 'imp', x: 12, y: 0 }, { turn: 3, type: 'archer', x: 0, y: 8 },
      { turn: 5, type: 'brute', x: 12, y: 8 }, { turn: 5, type: 'imp', x: 0, y: 0 },
    ],
  },
  {
    name: '4 · The Drowned Steps', objective: 'rout',
    objectiveText: 'ROUT — break the summoner and its host',
    intro: 'Flooded terraces. A summoner refills the ranks — kill it first.',
    parTurns: 8,
    tiles: [
      '...HH..WW....',
      '.F.HH.WWW..F.',
      '......WW..R..',
      '..FF..BB.....',
      '......WW..FF.',
      '.R....WW.....',
      '....F.BB..H..',
      '..H...WW..HH.',
      '......WW.....',
    ],
    heroes: [[1, 3], [1, 5], [0, 4], [2, 6], [2, 4], [0, 2]],
    enemies: [
      ['summoner', 11, 4], ['imp', 9, 3], ['archer', 12, 2], ['hexer', 10, 6],
      ['imp', 8, 5], ['archer', 12, 6], ['imp', 9, 7], ['brute', 10, 4],
    ],
  },
  {
    name: '5 · Emberpine Maze', objective: 'seize',
    objectiveText: 'SEIZE — claim the beacon ★ beyond the pines',
    intro: 'A forest that hides archers — until Ilsa sets it alight.',
    parTurns: 8,
    tiles: [
      '.FF.FF..FF.*.',
      '.F...F.FF.F..',
      '.F.FF..F..FF.',
      '...F..MM..F..',
      '.FF...MM.FF..',
      '..F.FF....F..',
      '.F..F.FF.F...',
      '.FF...F...FF.',
      '...HH..F.....',
    ],
    heroes: [[0, 4], [0, 2], [0, 6], [1, 7], [1, 4], [0, 8]],
    enemies: [
      ['archer', 6, 1], ['archer', 9, 5], ['brute', 10, 2], ['hexer', 8, 7],
      ['imp', 5, 5], ['imp', 11, 4], ['summoner', 12, 2], ['imp', 8, 3],
    ],
  },
  {
    name: '6 · Heart of the Caldera', objective: 'boss',
    objectiveText: 'SLAY THE MAGMA WARDEN ♛',
    intro: 'The caldera heart. Everything the company learned, spent in one fight.',
    parTurns: 9,
    tiles: [
      '..LL....LL...',
      '.L..FF....L..',
      '....F..H.....',
      '.H..LLLL..R..',
      '.....BB......',
      '..R.LLLL..H..',
      '....F....F...',
      '.L...HH....L.',
      '..LL......LL.',
    ],
    heroes: [[1, 3], [1, 5], [0, 4], [2, 6], [2, 4], [0, 6]],
    enemies: [
      ['warden', 10, 4], ['summoner', 12, 2], ['hexer', 11, 6], ['archer', 12, 4],
      ['imp', 8, 3], ['imp', 8, 5], ['brute', 9, 6], ['imp', 7, 4],
    ],
  },
];

/** Normalise a campaign entry into the mutable map object the battle state carries. */
export function buildMap(mapIndex) {
  const def = CAMPAIGN_MAPS[mapIndex];
  return {
    index: mapIndex,
    name: def.name,
    objective: def.objective,
    objectiveText: def.objectiveText,
    intro: def.intro,
    parTurns: def.parTurns,
    surviveTurns: def.surviveTurns || 0,
    cols: 13,
    rows: 9,
    tiles: def.tiles.map((row) => row.split('')),
    heroSpawns: def.heroes,
    enemySpawns: def.enemies,
    reinforcements: def.reinforcements || [],
  };
}
