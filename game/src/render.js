// Canvas renderer: aurora sky, a projected fjord mesh, camps, rings,
// the ice strip and the little red floatplane in chase or cockpit view.
import {
  terrainHeight, channelCentre, RUNWAY, LIGHTHOUSE, CAMPS, CABINS, BOATS,
} from "./world.js";
import { stepCrate } from "./physics.js";

const W = 1280;
const H = 720;

export class Camera {
  constructor(plane, mode) {
    const back = mode === "cockpit" ? 2 : 46;
    const lift = mode === "cockpit" ? 3.4 : 15;
    this.x = plane.x - Math.sin(plane.heading) * back;
    this.z = plane.z - Math.cos(plane.heading) * back;
    this.y = plane.y + lift;
    this.heading = plane.heading;
    this.pitch = plane.pitch * 0.55;
    this.roll = plane.roll * 0.35;
    this.focal = H * 0.92;
    this.horizon = H * 0.46;
  }

  project(x, y, z) {
    const dx = x - this.x;
    const dz = z - this.z;
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    const side = dx * cos - dz * sin;
    const ahead = dx * sin + dz * cos;
    if (ahead < 6) return null;
    const up = (y - this.y) - ahead * Math.tan(this.pitch);
    let sx = W / 2 + side * this.focal / ahead;
    let sy = this.horizon - up * this.focal / ahead;
    if (this.roll) {
      const rx = sx - W / 2;
      const ry = sy - this.horizon;
      const c = Math.cos(-this.roll);
      const s = Math.sin(-this.roll);
      sx = W / 2 + rx * c - ry * s;
      sy = this.horizon + rx * s + ry * c;
    }
    return { x: sx, y: sy, depth: ahead, scale: this.focal / ahead };
  }
}

export function drawScene(ctx, state) {
  const { plane, mission, objective, crates, time, cameraMode } = state;
  const camera = new Camera(plane, cameraMode);
  drawSky(ctx, plane, mission.weather, time);
  drawTerrain(ctx, camera, plane, time);
  drawRunway(ctx, camera, time);
  drawHarbour(ctx, camera, time);
  for (const camp of CAMPS) drawCamp(ctx, camera, camp, time, objective);
  if (objective?.kind === "ring") drawRing(ctx, camera, objective, time);
  if (objective?.kind === "drop" && !plane.onGround) {
    drawDropAim(ctx, camera, plane, objective, mission.wind, time);
  }
  if (objective?.kind === "land") drawApproachLights(ctx, camera, time);
  for (const crate of crates) drawCrate(ctx, camera, crate, time);
  if (mission.weather === "storm") drawSnow(ctx, plane, time);
  if (cameraMode === "cockpit") drawCockpit(ctx, plane, time);
  else drawFloatplane(ctx, plane, time);
  if (mission.weather === "storm") {
    ctx.fillStyle = "rgba(210,228,242,0.10)";
    ctx.fillRect(0, 0, W, H);
  }
  return camera;
}

function drawSky(ctx, plane, weather, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  gradient.addColorStop(0, weather === "storm" ? "#16283d" : "#061630");
  gradient.addColorStop(0.55, weather === "storm" ? "#33506e" : "#0d3355");
  gradient.addColorStop(1, "#7fb6c9");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  // Deterministic stars that swing gently with the heading.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 150; i++) {
    const seed = Math.sin(i * 127.1) * 43758.5453;
    const frac = seed - Math.floor(seed);
    const sx = ((frac * 1600 - plane.heading * 180) % 1400 + 1400) % 1400 - 60;
    const sy = (Math.sin(i * 311.7) * 0.5 + 0.5) * 300 + 12;
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.8 + i));
    ctx.globalAlpha = weather === "storm" ? twinkle * 0.25 : twinkle;
    ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;

  // Moon with a soft halo, fixed to the north-east sky.
  const moonX = W * 0.82 - Math.sin(plane.heading) * 120;
  const halo = ctx.createRadialGradient(moonX, 96, 8, moonX, 96, 110);
  halo.addColorStop(0, "rgba(255,246,214,0.75)");
  halo.addColorStop(1, "rgba(255,246,214,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 120, -20, 240, 240);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath();
  ctx.arc(moonX, 96, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(214,196,150,0.55)";
  ctx.beginPath();
  ctx.arc(moonX - 9, 88, 6, 0, Math.PI * 2);
  ctx.arc(moonX + 10, 106, 4.5, 0, Math.PI * 2);
  ctx.fill();

  if (weather !== "storm") drawAurora(ctx, plane, time);

  // Far ridge silhouettes, two parallax layers.
  ridgeLayer(ctx, plane.heading, 26, "#173d5c", 0.55);
  ridgeLayer(ctx, plane.heading * 1.6 + 2, 44, "#0f2c47", 0.8);
}

function drawAurora(ctx, plane, time) {
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 32) {
      const wave = Math.sin(x / 260 + time * 0.24 + band * 1.5 + plane.heading)
        + 0.55 * Math.sin(x / 97 - time * 0.4 + band);
      const y = 66 + band * 44 + wave * 30;
      if (x === -40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = W + 40; x >= -40; x -= 32) {
      const wave = Math.sin(x / 260 + time * 0.24 + band * 1.5 + plane.heading)
        + 0.55 * Math.sin(x / 97 - time * 0.4 + band);
      ctx.lineTo(x, 66 + band * 44 + wave * 30 + 74 + band * 26);
    }
    ctx.closePath();
    const colours = ["rgba(74,255,190,0.20)", "rgba(64,200,255,0.15)", "rgba(178,120,255,0.11)"];
    ctx.fillStyle = colours[band];
    ctx.fill();
  }
  // Curtain rays hanging from the brightest band.
  ctx.strokeStyle = "rgba(120,255,205,0.10)";
  ctx.lineWidth = 7;
  for (let i = 0; i < 22; i++) {
    const x = i * 62 + Math.sin(time * 0.5 + i * 1.7) * 22;
    const top = 84 + Math.sin(x / 240 + time * 0.24) * 26;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + 26, top + 62, x + 12 + (i % 4) * 9, top + 118 + (i % 5) * 16);
    ctx.stroke();
  }
}

function ridgeLayer(ctx, heading, height, colour, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.52);
  for (let x = 0; x <= W; x += 40) {
    const y = H * 0.52 - height
      - Math.abs(Math.sin(x / 190 + heading * 2.2)) * height * 1.7
      - Math.abs(Math.sin(x / 67 + heading * 5)) * height * 0.5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function terrainColour(height, slope, x, z, time) {
  const inChannel = Math.abs(x - channelCentre(z)) < 520;
  if (height < 1.5 && inChannel) return "#175d7d";
  void time;
  // Moonlit snow is blue-grey, never paper white; steep faces show rock,
  // low sheltered slopes hold dark pine forest.
  const variation = Math.abs(Math.sin(x * 0.021 + z * 0.017)) * 0.5
    + Math.abs(Math.sin(x * 0.004 - z * 0.006)) * 0.5;
  if (height < 5) return variation > 0.6 ? "#8fb4c6" : "#a5c4d4";
  if (slope > 0.55) return variation > 0.5 ? "#35505e" : "#28424f";
  if (height < 55) return variation > 0.45 ? "#24503f" : "#2f5f4a";
  if (height < 120) return variation > 0.5 ? "#6d97ab" : "#7fa8ba";
  if (height < 210) return variation > 0.5 ? "#9dbfd0" : "#aecddd";
  return "#d3e5ee";
}

function drawTerrain(ctx, camera, plane, time) {
  const step = 125;
  const extent = 2750;
  const baseX = Math.round(plane.x / step) * step;
  const baseZ = Math.round(plane.z / step) * step;
  const quads = [];
  for (let gx = -extent; gx < extent; gx += step) {
    for (let gz = -extent; gz < extent; gz += step) {
      const x = baseX + gx;
      const z = baseZ + gz;
      const corners = [
        [x, z], [x + step, z], [x + step, z + step], [x, z + step],
      ].map(([cx, cz]) => ({ x: cx, z: cz, y: terrainHeight(cx, cz) }));
      const midX = x + step / 2;
      const midZ = z + step / 2;
      const midY = corners.reduce((sum, c) => sum + c.y, 0) / 4;
      const probe = camera.project(midX, midY, midZ);
      if (!probe || probe.depth > 4600) continue;
      if (probe.x < -420 || probe.x > W + 420 || probe.y < -320 || probe.y > H + 420) continue;
      quads.push({ corners, midX, midZ, midY, depth: probe.depth });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const quad of quads) {
    const points = quad.corners.map((c) => camera.project(c.x, c.y, c.z));
    if (points.some((p) => !p)) continue;
    const heights = quad.corners.map((c) => c.y);
    const slope = (Math.max(...heights) - Math.min(...heights)) / step;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fillStyle = terrainColour(quad.midY, slope, quad.midX, quad.midZ, time);
    ctx.fill();
    ctx.strokeStyle = "rgba(10,40,60,0.13)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  drawTrees(ctx, camera, plane);
}

function drawTrees(ctx, camera, plane) {
  const step = 150;
  const baseX = Math.round(plane.x / step) * step;
  const baseZ = Math.round(plane.z / step) * step;
  const trees = [];
  for (let gx = -1900; gx <= 1900; gx += step) {
    for (let gz = -1900; gz <= 1900; gz += step) {
      const x = baseX + gx + ((gx * 31 + gz * 17) % 70);
      const z = baseZ + gz + ((gx * 13 - gz * 29) % 70);
      const seed = Math.abs(Math.sin(x * 12.9898 + z * 78.233)) % 1;
      if (seed > 0.42) continue;
      const y = terrainHeight(x, z);
      if (y < 9 || y > 150) continue;
      const p = camera.project(x, y, z);
      if (!p || p.depth > 2400 || p.x < -60 || p.x > W + 60) continue;
      trees.push({ p, size: 15 + seed * 14 });
    }
  }
  trees.sort((a, b) => b.p.depth - a.p.depth);
  for (const tree of trees) {
    const h = tree.size * tree.p.scale;
    if (h < 2.5) continue;
    const w = h * 0.34;
    ctx.fillStyle = "#123c33";
    ctx.beginPath();
    ctx.moveTo(tree.p.x, tree.p.y - h);
    ctx.lineTo(tree.p.x - w, tree.p.y);
    ctx.lineTo(tree.p.x + w, tree.p.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.moveTo(tree.p.x, tree.p.y - h);
    ctx.lineTo(tree.p.x - w * 0.4, tree.p.y - h * 0.62);
    ctx.lineTo(tree.p.x + w * 0.4, tree.p.y - h * 0.62);
    ctx.closePath();
    ctx.fill();
  }
}

function polygon(ctx, camera, points, fill, stroke) {
  const projected = points.map(([x, y, z]) => camera.project(x, y, z));
  if (projected.some((p) => !p)) return null;
  ctx.beginPath();
  ctx.moveTo(projected[0].x, projected[0].y);
  for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].x, projected[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  return projected;
}

function drawRunway(ctx, camera, time) {
  const { x, z, length, width } = RUNWAY;
  const y = 4.2;
  polygon(ctx, camera, [
    [x - width / 2, y, z - length / 2], [x + width / 2, y, z - length / 2],
    [x + width / 2, y, z + length / 2], [x - width / 2, y, z + length / 2],
  ], "#9fc4d4", "rgba(255,255,255,0.8)");
  // Centreline dashes and threshold bars.
  ctx.fillStyle = "#ffffff";
  for (let d = -length / 2 + 60; d < length / 2 - 40; d += 110) {
    polygon(ctx, camera, [
      [x - 3, y + 0.3, z + d], [x + 3, y + 0.3, z + d],
      [x + 3, y + 0.3, z + d + 52], [x - 3, y + 0.3, z + d + 52],
    ], "#ffffff");
  }
  for (const end of [-1, 1]) {
    for (let bar = -2; bar <= 2; bar++) {
      polygon(ctx, camera, [
        [x + bar * 16 - 4, y + 0.3, z + end * (length / 2 - 46)],
        [x + bar * 16 + 4, y + 0.3, z + end * (length / 2 - 46)],
        [x + bar * 16 + 4, y + 0.3, z + end * (length / 2 - 8)],
        [x + bar * 16 - 4, y + 0.3, z + end * (length / 2 - 8)],
      ], "#ffd166");
    }
  }
  // Edge lights, amber and breathing.
  for (let d = -length / 2; d <= length / 2; d += 92) {
    for (const side of [-1, 1]) {
      const p = camera.project(x + side * (width / 2 + 9), y + 3, z + d);
      if (!p) continue;
      const glow = 0.65 + 0.35 * Math.sin(time * 3 + d * 0.05);
      ctx.fillStyle = `rgba(255,190,80,${glow})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, 2.6 * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawLabel(ctx, camera, x, 60, z, "HOME ICE STRIP", "#ffe9b0");
}

function drawApproachLights(ctx, camera, time) {
  // A green rabbit of lights running in to the threshold.
  for (let i = 0; i < 7; i++) {
    const z = RUNWAY.z - RUNWAY.length / 2 - 90 - i * 110;
    const p = camera.project(RUNWAY.x, 8, z);
    if (!p) continue;
    const phase = (time * 2.2 - i * 0.35) % 1;
    ctx.fillStyle = phase < 0.35 ? "#5dff9d" : "rgba(93,255,157,0.35)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, 4 * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHarbour(ctx, camera, time) {
  for (const cabin of CABINS) {
    const y = terrainHeight(cabin.x, cabin.z);
    const p = camera.project(cabin.x, y, cabin.z);
    if (!p || p.depth > 2600) continue;
    const s = p.scale;
    ctx.fillStyle = "#5a3b2a";
    ctx.fillRect(p.x - 11 * s, p.y - 11 * s, 22 * s, 11 * s);
    ctx.fillStyle = "#e8f3f7";
    ctx.beginPath();
    ctx.moveTo(p.x - 14 * s, p.y - 11 * s);
    ctx.lineTo(p.x, p.y - 20 * s);
    ctx.lineTo(p.x + 14 * s, p.y - 11 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(p.x - 3.4 * s, p.y - 8 * s, 6.8 * s, 5.4 * s);
  }
  for (const boat of BOATS) {
    const p = camera.project(boat.x, 1, boat.z);
    if (!p || p.depth > 2600) continue;
    const s = p.scale;
    ctx.fillStyle = "#274b63";
    ctx.beginPath();
    ctx.moveTo(p.x - 26 * s, p.y);
    ctx.lineTo(p.x + 30 * s, p.y);
    ctx.lineTo(p.x + 18 * s, p.y + 8 * s);
    ctx.lineTo(p.x - 16 * s, p.y + 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f4f7f9";
    ctx.fillRect(p.x - 8 * s, p.y - 13 * s, 18 * s, 12 * s);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(p.x - 5 * s, p.y - 10 * s, 4 * s, 4 * s);
    ctx.fillRect(p.x + 3 * s, p.y - 10 * s, 4 * s, 4 * s);
  }
  // Lighthouse with a slow sweeping beam.
  const baseY = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const p = camera.project(LIGHTHOUSE.x, baseY, LIGHTHOUSE.z);
  if (p && p.depth < 3400) {
    const s = p.scale;
    for (let band = 0; band < 4; band++) {
      ctx.fillStyle = band % 2 ? "#d64541" : "#f4f7f9";
      const w = (15 - band * 2.2) * s;
      ctx.fillRect(p.x - w / 2, p.y - (band + 1) * 17 * s, w, 17 * s);
    }
    const lampY = p.y - 74 * s;
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath();
    ctx.arc(p.x, lampY, Math.max(2.4, 6 * s), 0, Math.PI * 2);
    ctx.fill();
    const beamAngle = Math.sin(time * 0.55) * 0.85;
    const beam = ctx.createLinearGradient(p.x, lampY, p.x + Math.cos(beamAngle) * 430 * s, lampY + Math.sin(beamAngle) * 90 * s);
    beam.addColorStop(0, "rgba(255,233,168,0.42)");
    beam.addColorStop(1, "rgba(255,233,168,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(p.x, lampY);
    ctx.lineTo(p.x + Math.cos(beamAngle - 0.09) * 440 * s, lampY + Math.sin(beamAngle - 0.09) * 440 * s * 0.28);
    ctx.lineTo(p.x + Math.cos(beamAngle + 0.09) * 440 * s, lampY + Math.sin(beamAngle + 0.09) * 440 * s * 0.28);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCamp(ctx, camera, camp, time, objective) {
  const y = terrainHeight(camp.x, camp.z);
  const p = camera.project(camp.x, y, camp.z);
  if (!p || p.depth > 3800) return;
  const s = p.scale;
  const isTarget = objective?.kind === "drop" && objective.camp === camp;
  // Flare column so a camp can be spotted from far up the fjord.
  const flare = ctx.createLinearGradient(p.x, p.y, p.x, p.y - 190 * s);
  flare.addColorStop(0, camp.colour);
  flare.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = isTarget ? 0.75 : 0.34;
  ctx.fillStyle = flare;
  const flareWidth = Math.max(2.5, (isTarget ? 13 : 8) * s);
  ctx.fillRect(p.x - flareWidth / 2, p.y - 190 * s, flareWidth, 190 * s);
  ctx.globalAlpha = 1;
  // Tent, fire and two tiny waving figures.
  ctx.fillStyle = camp.colour;
  ctx.beginPath();
  ctx.moveTo(p.x - 17 * s, p.y);
  ctx.lineTo(p.x, p.y - 21 * s);
  ctx.lineTo(p.x + 17 * s, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#17324a";
  ctx.beginPath();
  ctx.moveTo(p.x - 6 * s, p.y);
  ctx.lineTo(p.x, p.y - 12 * s);
  ctx.lineTo(p.x + 6 * s, p.y);
  ctx.closePath();
  ctx.fill();
  const flicker = 0.75 + 0.25 * Math.sin(time * 11 + camp.x);
  ctx.fillStyle = `rgba(255,150,60,${flicker})`;
  ctx.beginPath();
  ctx.arc(p.x + 26 * s, p.y - 4 * s, Math.max(1.6, 5.5 * s * flicker), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#10263a";
  ctx.lineWidth = Math.max(1.2, 2.4 * s);
  for (const offset of [38, 50]) {
    const fx = p.x + offset * s;
    const wave = Math.sin(time * 6 + offset) * 5 * s;
    ctx.beginPath();
    ctx.moveTo(fx, p.y);
    ctx.lineTo(fx, p.y - 11 * s);
    ctx.moveTo(fx, p.y - 9 * s);
    ctx.lineTo(fx + 6 * s, p.y - 15 * s + wave);
    ctx.stroke();
  }
  if (isTarget) {
    const pulse = 1 + Math.sin(time * 4) * 0.12;
    ctx.strokeStyle = camp.colour;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4 * s, 150 * s * pulse, 34 * s * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawLabel(ctx, camera, camp.x, y + 120, camp.z, camp.name.toUpperCase(), camp.colour);
  }
}

function drawRing(ctx, camera, ring, time) {
  const centre = camera.project(ring.x, ring.y, ring.z);
  if (!centre) return;
  // The ring faces the pilot: build its circle in camera space, then
  // give it a second inner hoop and chasing lights for depth.
  const radiusPx = ring.radius * centre.scale;
  if (radiusPx < 4) return;
  const glow = ctx.createRadialGradient(centre.x, centre.y, radiusPx * 0.7, centre.x, centre.y, radiusPx * 1.35);
  glow.addColorStop(0, "rgba(125,240,200,0)");
  glow.addColorStop(0.8, "rgba(125,240,200,0.28)");
  glow.addColorStop(1, "rgba(125,240,200,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radiusPx * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(3, radiusPx * 0.075);
  ctx.strokeStyle = "#7df0c8";
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radiusPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.6, radiusPx * 0.035);
  ctx.strokeStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radiusPx * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * Math.PI * 2 + time * 1.8;
    ctx.fillStyle = i % 3 === 0 ? "#ffffff" : "#7df0c8";
    ctx.beginPath();
    ctx.arc(
      centre.x + Math.cos(angle) * radiusPx,
      centre.y + Math.sin(angle) * radiusPx,
      Math.max(1.8, radiusPx * 0.045), 0, Math.PI * 2,
    );
    ctx.fill();
  }
  drawLabel(ctx, camera, ring.x, ring.y + ring.radius + 34, ring.z, "SIGNAL RING", "#7df0c8");
}

function drawDropAim(ctx, camera, plane, objective, wind, time) {
  // Simulate the parachute drop so the pilot sees where a crate
  // released right now would land: green inside the camp circle.
  const ghost = {
    x: plane.x, y: plane.y - 3, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.82,
    vz: Math.cos(plane.heading) * plane.speed * 0.82,
    vy: Math.min(0, plane.verticalSpeed),
    landed: false, scored: true, sway: 0,
  };
  for (let t = 0; t < 40 && !ghost.landed; t += 0.2) {
    stepCrate(ghost, wind, 0.2, time + t);
  }
  const p = camera.project(ghost.x, ghost.y + 2, ghost.z);
  if (!p) return;
  const inside = Math.hypot(ghost.x - objective.x, ghost.z - objective.z)
    <= objective.radius;
  ctx.strokeStyle = inside ? "#5dff9d" : "rgba(255,209,102,0.9)";
  ctx.lineWidth = 3;
  const r = 17 + Math.sin(time * 5) * 3;
  ctx.beginPath();
  ctx.moveTo(p.x - r, p.y - r * 0.45);
  ctx.lineTo(p.x + r, p.y + r * 0.45);
  ctx.moveTo(p.x + r, p.y - r * 0.45);
  ctx.lineTo(p.x - r, p.y + r * 0.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 1.25, r * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCrate(ctx, camera, crate, time) {
  const p = camera.project(crate.x, crate.y, crate.z);
  if (!p) return;
  const s = p.scale;
  if (!crate.landed) {
    ctx.fillStyle = "#ff8c42";
    ctx.beginPath();
    ctx.arc(p.x, p.y - 17 * s, 19 * s, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(p.x, p.y - 17 * s, 11 * s, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = Math.max(1, 1.4 * s);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(p.x + side * 18 * s, p.y - 17 * s);
      ctx.lineTo(p.x + side * 6 * s, p.y - 3 * s);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#b5763a";
  ctx.fillRect(p.x - 8 * s, p.y - 8 * s, 16 * s, 13 * s);
  ctx.strokeStyle = "#6e451f";
  ctx.lineWidth = Math.max(1, 1.6 * s);
  ctx.strokeRect(p.x - 8 * s, p.y - 8 * s, 16 * s, 13 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - 8 * s, p.y - 8 * s);
  ctx.lineTo(p.x + 8 * s, p.y + 5 * s);
  ctx.moveTo(p.x + 8 * s, p.y - 8 * s);
  ctx.lineTo(p.x - 8 * s, p.y + 5 * s);
  ctx.stroke();
  void time;
}

function drawSnow(ctx, plane, time) {
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const seedX = (Math.sin(i * 91.7) * 0.5 + 0.5) * W;
    const seedY = (Math.sin(i * 47.3) * 0.5 + 0.5) * H;
    const x = (seedX + time * (140 + plane.speed)) % (W + 80) - 40;
    const y = (seedY + time * 260) % (H + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 14 - plane.speed * 0.12, y + 7);
  }
  ctx.stroke();
}

function drawLabel(ctx, camera, x, y, z, text, colour) {
  const p = camera.project(x, y, z);
  if (!p || p.depth > 4200) return;
  ctx.font = "700 15px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  const width = ctx.measureText(text).width + 22;
  ctx.fillStyle = "rgba(4,26,40,0.72)";
  ctx.beginPath();
  ctx.roundRect(p.x - width / 2, p.y - 15, width, 27, 13);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.fillText(text, p.x, p.y + 4);
}

export function drawFloatplane(ctx, plane, time) {
  const cx = W / 2 + Math.sin(plane.roll) * 26;
  const cy = H * 0.685 - plane.pitch * 90 + Math.sin(time * 2.1) * 2.5
    + (plane.buffet ? Math.sin(time * 47) * plane.buffet * 4 : 0);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  const s = 1.16;
  ctx.scale(s, s);

  // Soft shadow of the wings on nothing but air: a dark blur beneath.
  ctx.fillStyle = "rgba(3,18,30,0.20)";
  ctx.beginPath();
  ctx.ellipse(0, 62, 150, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = "#b7372f";
  ctx.beginPath();
  ctx.moveTo(-58, 26); ctx.lineTo(58, 26); ctx.lineTo(42, 38); ctx.lineTo(-42, 38);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 24); ctx.lineTo(0, -34); ctx.lineTo(12, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(-2.5, -30, 5, 30);

  // Main wing with struts, slightly dihedral.
  ctx.fillStyle = "#d64541";
  ctx.beginPath();
  ctx.moveTo(-168, -16); ctx.lineTo(-18, -30); ctx.lineTo(18, -30); ctx.lineTo(168, -16);
  ctx.lineTo(160, 2); ctx.lineTo(20, -8); ctx.lineTo(-20, -8); ctx.lineTo(-160, 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(-168, -16, 336, 4);
  ctx.fillStyle = "#f4f7f9";
  ctx.fillRect(-150, -14, 34, 12);
  ctx.fillRect(116, -14, 34, 12);
  ctx.strokeStyle = "#7c2721";
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, 26);
    ctx.lineTo(side * 92, -10);
    ctx.moveTo(side * 16, 26);
    ctx.lineTo(side * 58, -12);
    ctx.stroke();
  }
  // Navigation lights.
  const blink = Math.sin(time * 5) > 0.55;
  ctx.fillStyle = "#ff4d4d";
  ctx.beginPath(); ctx.arc(-166, -8, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#39ff88";
  ctx.beginPath(); ctx.arc(166, -8, 4.5, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, -38, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Fuselage, seen from behind and above.
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, "#a52f29");
  body.addColorStop(0.5, "#e0574f");
  body.addColorStop(1, "#a52f29");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17, -58);
  ctx.quadraticCurveTo(0, -70, 17, -58);
  ctx.quadraticCurveTo(27, -6, 15, 42);
  ctx.quadraticCurveTo(0, 54, -15, 42);
  ctx.quadraticCurveTo(-27, -6, -17, -58);
  ctx.closePath();
  ctx.fill();
  // Cabin glass with the pilot's helmet inside.
  ctx.fillStyle = "#bfe9ff";
  ctx.beginPath();
  ctx.ellipse(0, -34, 15, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(0, -30, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17324a";
  ctx.fillRect(-8.5, -34, 17, 4.5);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(-6, -44, 5, 10, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Cream cheatline and registration.
  ctx.fillStyle = "#fff3d6";
  ctx.fillRect(-19, 6, 38, 7);
  ctx.fillStyle = "#17324a";
  ctx.font = "800 10px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LN-AUR", 0, 30);

  // Floats on their struts.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#5d6d78";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(side * 14, 18); ctx.lineTo(side * 44, 48);
    ctx.moveTo(side * 14, 38); ctx.lineTo(side * 44, 56);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(side * 30, 0, side * 58, 0);
    floatGrad.addColorStop(0, "#dfe9ee");
    floatGrad.addColorStop(1, "#8fa9b5");
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 44 - 13, 46);
    ctx.quadraticCurveTo(side * 44, 40, side * 44 + 13, 46);
    ctx.lineTo(side * 44 + 10, 68);
    ctx.quadraticCurveTo(side * 44, 76, side * 44 - 10, 68);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d64541";
    ctx.fillRect(side * 44 - 11, 54, 22, 5);
  }

  // Propeller blur ahead of the nose.
  ctx.save();
  ctx.translate(0, -64);
  ctx.globalAlpha = 0.30 + plane.throttle * 0.3;
  ctx.fillStyle = "#dfe9ee";
  ctx.beginPath();
  ctx.ellipse(0, 0, 58, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(plane.propAngle);
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = "#2b2b2b";
  ctx.fillRect(-56, -3.4, 112, 6.8);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(-56, -3.4, 9, 6.8);
  ctx.fillRect(47, -3.4, 9, 6.8);
  ctx.restore();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(0, -64, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCockpit(ctx, plane, time) {
  // Windshield pillars and the nose over the panel.
  ctx.fillStyle = "#1d2b36";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(190, 0); ctx.lineTo(330, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W - 190, 0); ctx.lineTo(W - 330, H); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 44);
  const noseY = H * 0.78 - plane.pitch * 60;
  ctx.fillStyle = "#d64541";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 120, H);
  ctx.quadraticCurveTo(W / 2 - 46, noseY, W / 2, noseY - 8);
  ctx.quadraticCurveTo(W / 2 + 46, noseY, W / 2 + 120, H);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(W / 2, noseY - 12);
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = "rgba(30,30,30,0.8)";
  ctx.fillRect(-150, -5, 300, 10);
  ctx.restore();
  ctx.fillStyle = "rgba(20,34,46,0.96)";
  ctx.beginPath();
  ctx.moveTo(210, H);
  ctx.quadraticCurveTo(W / 2, H * 0.80, W - 210, H);
  ctx.closePath();
  ctx.fill();
  void time;
}
