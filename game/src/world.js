// The fjord itself: terrain height, named places and the three sorties.
// Coordinates are metres. x runs east, z runs north, y is altitude.
// Heading 0 faces north, heading 90 degrees faces east.

export const RUNWAY = { x: 980, z: -900, length: 980, width: 96, heading: 0 };
export const LIGHTHOUSE = { x: -430, z: 2350 };
export const HARBOUR = { x: 620, z: 1550 };

export const CAMPS = [
  { name: "Kittiwake Camp", x: -760, z: 900, colour: "#ffb454" },
  { name: "Seal Rock Party", x: 840, z: 2600, colour: "#ff7d9c" },
  { name: "Blue Ice Survey", x: -980, z: 3900, colour: "#7dd7ff" },
  { name: "Fox Den Climbers", x: 760, z: 5200, colour: "#b6ff8a" },
];

export const CABINS = [
  { x: 700, z: 1480 }, { x: 780, z: 1620 }, { x: 640, z: 1700 },
  { x: -820, z: 2100 }, { x: -900, z: 2250 }, { x: 880, z: -250 },
  { x: 1120, z: -1400 }, { x: -700, z: 4700 }, { x: 820, z: 3350 },
];

export const BOATS = [
  { x: 120, z: 700, heading: 0.4 }, { x: -260, z: 2050, heading: -0.3 },
  { x: 300, z: 3400, heading: 0.2 }, { x: -140, z: 4850, heading: 0.9 },
];

function hash2(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x, z, scale) {
  const gx = x / scale;
  const gz = z / scale;
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function channelCentre(z) {
  return 520 * Math.sin(z / 2100) + 180 * Math.sin(z / 760 + 1.7);
}

function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  const fromChannel = Math.abs(x - channelCentre(z));
  const shore = smoothstep(380, 1750, fromChannel);
  let height = -14 + shore * 205;
  height += shore * 95 * valueNoise(x, z, 900);
  height += shore * 38 * valueNoise(x + 4000, z - 2500, 340);
  height += 18 * valueNoise(x - 9000, z + 6000, 150) * shore;
  // A frozen side lake carries the home ice strip; keep it billiard flat.
  const dx = x - RUNWAY.x;
  const dz = z - RUNWAY.z;
  const lakeDistance = Math.hypot(dx / 760, dz / 1650);
  const flat = smoothstep(1.45, 0.5, lakeDistance);
  height = height * (1 - flat) + 3 * flat;
  // Gentle shelves where the rescue camps pitch their tents.
  for (const camp of CAMPS) {
    const d = Math.hypot(x - camp.x, z - camp.z);
    const shelf = smoothstep(320, 90, d);
    height = height * (1 - shelf * 0.85) + 26 * shelf * 0.85;
  }
  return height;
}

export function isWater(x, z) {
  return terrainHeight(x, z) < 1.5 && Math.abs(x - channelCentre(z)) < 520;
}

export function nearRunway(x, z, pad = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + pad
    && Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + pad;
}

const ring = (x, y, z, label) => ({ kind: "ring", x, y, z, radius: 58, label });
const drop = (camp) => ({
  kind: "drop", x: camp.x, y: 30, z: camp.z, radius: 150,
  label: `Drop supplies at ${camp.name}`, camp,
});
const land = () => ({
  kind: "land", x: RUNWAY.x, y: 6, z: RUNWAY.z, radius: 520,
  label: "Land on the home ice strip",
});

export const MISSIONS = [
  {
    id: "patrol",
    name: "1 · Signal Ring Patrol",
    blurb: "Thread five aurora rings up the fjord, then land at home.",
    weather: "calm",
    wind: 2,
    start: { x: 60, y: 300, z: -1500, heading: 4, speed: 66 },
    objectives: [
      ring(80, 300, -500, "Ring one — over the harbour mouth"),
      ring(-260, 360, 650, "Ring two — mind the headland"),
      ring(240, 300, 1750, "Ring three — past the lighthouse"),
      ring(-180, 410, 2900, "Ring four — climb for the narrows"),
      ring(320, 340, 4050, "Ring five — the far bend"),
      land(),
    ],
  },
  {
    id: "rescue",
    name: "2 · Aurora Rescue Drops",
    blurb: "Four stranded camps, four crates. Slow down, aim, let go.",
    weather: "breeze",
    wind: 7,
    start: { x: 0, y: 340, z: -1700, heading: 0, speed: 64 },
    objectives: [
      ring(-120, 330, -350, "Climb through the first signal ring"),
      drop(CAMPS[0]),
      drop(CAMPS[1]),
      ring(60, 430, 3250, "High ring over the blue ice"),
      drop(CAMPS[2]),
      drop(CAMPS[3]),
      land(),
    ],
  },
  {
    id: "storm",
    name: "3 · Storm Return",
    blurb: "Snow squalls, a gusting crosswind and one short ice strip.",
    weather: "storm",
    wind: 16,
    start: { x: -500, y: 430, z: 2600, heading: 168, speed: 72 },
    objectives: [
      ring(-80, 400, 1450, "Ride the squall through the ring"),
      drop(CAMPS[0]),
      ring(420, 330, -150, "Line up for home"),
      land(),
    ],
  },
];

export function compassName(headingDegrees) {
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return names[Math.round(((headingDegrees % 360) + 360) % 360 / 45) % 8];
}
