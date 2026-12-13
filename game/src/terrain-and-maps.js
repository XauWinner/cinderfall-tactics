// Terrain that changes the plan: forest cover that makes shots miss, highland that rewards
// the climb, lava and deep water you shove enemies into, mountains that block sight lines,
// bridges that become choke points, and glowing beacons you must seize.

export const TERRAIN = {
  '.': { id: 'plain', name: 'Ashen Plain', moveCost: 1, cover: 0, passable: true },
  'F': { id: 'forest', name: 'Emberpine Forest', moveCost: 2, cover: 20, passable: true },
  'H': { id: 'highland', name: 'Highland', moveCost: 2, cover: 0, passable: true, high: true },
  'R': { id: 'ruin', name: 'Old Ruin', moveCost: 1, cover: 15, passable: true },
  'B': { id: 'bridge', name: 'Stone Bridge', moveCost: 1, cover: 0, passable: true, bridge: true },
  '*': { id: 'beacon', name: 'Signal Beacon', moveCost: 1, cover: 0, passable: true, objective: true },
  'W': { id: 'water', name: 'Deep Water', moveCost: Infinity, cover: 0, passable: false, hazard: 'water' },
  'L': { id: 'lava', name: 'Lava', moveCost: Infinity, cover: 0, passable: false, hazard: 'lava' },
  'M': { id: 'mountain', name: 'Cinder Peak', moveCost: Infinity, cover: 0, passable: false, blocksSight: true },
  'S': { id: 'scorched', name: 'Scorched Earth', moveCost: 1, cover: 0, passable: true },
};

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= map.cols || y >= map.rows) return TERRAIN.M;
  return TERRAIN[map.tiles[y][x]] || TERRAIN['.'];
}

export function terrainCharAt(map, x, y) {
  if (x < 0 || y < 0 || x >= map.cols || y >= map.rows) return 'M';
  return map.tiles[y][x];
}

/** One-line tactical note shown when the cursor rests on a tile. */
export function describeTerrain(map, x, y) {
  const t = terrainAt(map, x, y);
  const notes = {
    plain: 'Open ground. No cover, no mercy.',
    forest: `Cover: +${t.cover}% evasion · move cost 2 · can be ignited`,
    highland: 'High ground: +10% hit, +1 damage · move cost 2',
    ruin: `Broken walls: +${t.cover}% evasion`,
    bridge: 'A choke point — hold it and the flank dies here.',
    beacon: 'Seize: end a hero action here to claim the beacon.',
    water: 'Impassable. Push a foe in: 4 damage, washed ashore.',
    lava: 'Impassable. Push a foe in: 8 damage + Burning.',
    mountain: 'Impassable. Blocks line of sight.',
    scorched: 'Burned-out cover. The forest is gone.',
  };
  return `${t.name} — ${notes[t.id] || ''}`;
}
