// Instruments: compass tape, speed and altitude tapes, the lit panel,
// objective card, fjord chart and every warning a pilot needs.
import { KNOTS, FEET, stallSpeed } from "./physics.js";
import { CAMPS, RUNWAY, terrainHeight, compassName } from "./world.js";

const W = 1280;
const H = 720;

export function drawHud(ctx, state) {
  const { plane, mission, objective, score, elapsed, camera } = state;
  drawCompassTape(ctx, plane);
  drawSpeedTape(ctx, plane);
  drawAltitudeTape(ctx, plane);
  drawObjectiveCard(ctx, state);
  drawChart(ctx, state);
  drawPanel(ctx, plane);
  drawObjectiveMarker(ctx, state, camera);
  drawWarnings(ctx, state);
  void mission; void objective; void score; void elapsed;
}

function panelBox(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = "rgba(5,24,40,0.78)";
  ctx.strokeStyle = "rgba(125,240,200,0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

function drawCompassTape(ctx, plane) {
  const heading = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  panelBox(ctx, W / 2 - 235, 16, 470, 52);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(W / 2 - 235, 16, 470, 52, 14);
  ctx.clip();
  ctx.textAlign = "center";
  for (let mark = -90; mark <= 90; mark += 15) {
    const value = Math.round((heading + mark) / 15) * 15;
    const offset = ((value - heading + 540) % 360) - 180;
    const x = W / 2 + offset * 4.6;
    const shown = ((value % 360) + 360) % 360;
    ctx.strokeStyle = "rgba(210,240,255,0.8)";
    ctx.lineWidth = shown % 45 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, shown % 45 === 0 ? 36 : 44);
    ctx.stroke();
    if (shown % 45 === 0) {
      ctx.fillStyle = shown === 0 ? "#ffd166" : "#eaf6ff";
      ctx.font = "800 17px 'Avenir Next', sans-serif";
      ctx.fillText(compassName(shown), x, 34);
    }
  }
  ctx.restore();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, 68);
  ctx.lineTo(W / 2 + 9, 68);
  ctx.lineTo(W / 2, 54);
  ctx.closePath();
  ctx.fill();
  ctx.font = "800 16px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${String(Math.round(heading)).padStart(3, "0")}°`, W / 2, 92);
}

function tape(ctx, x, value, step, format, title, dangerBelow, top = 150, height = 330) {
  panelBox(ctx, x, top, 104, height);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, top, 104, height, 14);
  ctx.clip();
  ctx.textAlign = "left";
  const centreY = top + height / 2;
  for (let i = -6; i <= 6; i++) {
    const shown = Math.round(value / step + i) * step;
    if (shown < 0) continue;
    const y = centreY - (shown - value) * (150 / (step * 3));
    if (y < top + 8 || y > top + height - 8) continue;
    ctx.strokeStyle = dangerBelow !== null && shown < dangerBelow
      ? "rgba(255,90,90,0.95)" : "rgba(210,240,255,0.75)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 62, y);
    ctx.lineTo(x + 92, y);
    ctx.stroke();
    ctx.fillStyle = dangerBelow !== null && shown < dangerBelow ? "#ff8a8a" : "#d8eef9";
    ctx.font = "700 15px 'Avenir Next', sans-serif";
    ctx.fillText(format(shown), x + 10, y + 5);
  }
  ctx.restore();
  // Current value flag.
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.roundRect(x + 8, centreY - 19, 88, 38, 9);
  ctx.fill();
  ctx.fillStyle = "#10263a";
  ctx.font = "900 21px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(format(Math.round(value)), x + 52, centreY + 7);
  ctx.fillStyle = "#7df0c8";
  ctx.font = "800 12px 'Avenir Next', sans-serif";
  ctx.fillText(title, x + 52, top - 8);
}

function drawSpeedTape(ctx, plane) {
  tape(ctx, 22, plane.speed * KNOTS, 10, (v) => `${v}`,
    "SPEED · KT", stallSpeed(plane) * KNOTS + 8);
}

function drawAltitudeTape(ctx, plane) {
  tape(ctx, W - 126, Math.max(0, plane.y * FEET), 200, (v) => `${v}`,
    "ALT · FT", null, 208, 272);
  const ground = Math.max(0, (plane.y - terrainHeight(plane.x, plane.z)) * FEET);
  panelBox(ctx, W - 126, 492, 104, 54);
  ctx.fillStyle = ground < 260 ? "#ff8a8a" : "#7df0c8";
  ctx.font = "800 12px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ABOVE GROUND", W - 74, 512);
  ctx.font = "900 20px 'Avenir Next', sans-serif";
  ctx.fillText(`${Math.round(ground)} ft`, W - 74, 536);
}

function drawObjectiveCard(ctx, state) {
  const { mission, objective, objectiveIndex, score, elapsed, plane } = state;
  panelBox(ctx, 22, 16, 356, 112);
  ctx.textAlign = "left";
  ctx.fillStyle = "#7df0c8";
  ctx.font = "800 12px 'Avenir Next', sans-serif";
  ctx.fillText(mission.name.toUpperCase(), 40, 42);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px 'Avenir Next', sans-serif";
  wrapText(ctx, objective ? objective.label : "Sortie complete", 40, 68, 322, 23, 2);
  const distance = objective
    ? Math.hypot(objective.x - plane.x, objective.z - plane.z) : 0;
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 15px 'Avenir Next', sans-serif";
  const clock = `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, "0")}`;
  ctx.fillText(
    `Objective ${Math.min(objectiveIndex + 1, mission.objectives.length)}/${mission.objectives.length}`
    + ` · ${distance > 950 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance)} m`}`
    + ` · Score ${score} · ${clock}`,
    40, 116,
  );
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(" ");
  let line = "";
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
      if (lines >= maxLines) return;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function drawChart(ctx, state) {
  const { plane, objective } = state;
  const cx = W - 100;
  const cy = 100;
  const radius = 78;
  ctx.fillStyle = "rgba(5,24,40,0.82)";
  ctx.strokeStyle = "rgba(125,240,200,0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
  ctx.clip();
  const scale = radius / 2600;
  const toChart = (x, z) => [
    cx + (x - plane.x) * scale,
    cy - (z - plane.z) * scale,
  ];
  // Fjord channel as a pale ribbon.
  ctx.strokeStyle = "rgba(90,180,220,0.75)";
  ctx.lineWidth = 17;
  ctx.beginPath();
  for (let z = plane.z - 2700; z <= plane.z + 2700; z += 220) {
    const [x, y] = toChart(520 * Math.sin(z / 2100) + 180 * Math.sin(z / 760 + 1.7), z);
    if (z === plane.z - 2700) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const [rx, ry] = toChart(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(rx - 3, ry - 15, 6, 30);
  for (const camp of CAMPS) {
    const [x, y] = toChart(camp.x, camp.z);
    ctx.fillStyle = camp.colour;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (objective) {
    const [x, y] = toChart(objective.x, objective.z);
    ctx.strokeStyle = "#7df0c8";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, 9 + Math.sin(state.time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Own ship, pointing along its heading.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.heading);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(8, 9);
  ctx.lineTo(0, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#7df0c8";
  ctx.font = "800 12px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("N", cx, cy - radius + 16);
}

function gauge(ctx, cx, cy, radius, fraction, label, value, colour) {
  ctx.fillStyle = "#0a1f33";
  ctx.strokeStyle = "rgba(190,225,245,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  ctx.strokeStyle = "rgba(210,240,255,0.35)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 7, start, start + sweep);
  ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 7, start, start + sweep * Math.min(1, Math.max(0, fraction)));
  ctx.stroke();
  const needle = start + sweep * Math.min(1, Math.max(0, fraction));
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (radius - 13), cy + Math.sin(needle) * (radius - 13));
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d8eef9";
  ctx.font = "800 11px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, cy + radius - 8);
  ctx.font = "900 15px 'Avenir Next', sans-serif";
  ctx.fillText(value, cx, cy + 20);
}

function drawPanel(ctx, plane) {
  panelBox(ctx, W / 2 - 330, H - 134, 660, 120, 18);
  gauge(ctx, W / 2 - 262, H - 66, 42, plane.throttle, "THROTTLE",
    `${Math.round(plane.throttle * 100)}%`, "#7df0c8");
  gauge(ctx, W / 2 - 158, H - 66, 42, plane.fuel / 100, "FUEL",
    `${Math.round(plane.fuel)}`, plane.fuel < 22 ? "#ff6b6b" : "#ffd166");
  gauge(ctx, W / 2 - 54, H - 66, 42, plane.hull / 100, "HULL",
    `${Math.round(plane.hull)}`, plane.hull < 45 ? "#ff6b6b" : "#8ad6ff");

  // Attitude ball.
  const ax = W / 2 + 56;
  const ay = H - 66;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, 42, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.roll);
  ctx.fillStyle = "#2e7fb8";
  ctx.fillRect(-60, -60 + plane.pitch * 70, 120, 60);
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(-60, plane.pitch * 70, 120, 60);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-60, plane.pitch * 70);
  ctx.lineTo(60, plane.pitch * 70);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(190,225,245,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ax, ay, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(ax - 24, ay);
  ctx.lineTo(ax - 7, ay);
  ctx.moveTo(ax + 7, ay);
  ctx.lineTo(ax + 24, ay);
  ctx.moveTo(ax, ay - 3);
  ctx.lineTo(ax, ay + 5);
  ctx.stroke();
  ctx.fillStyle = "#d8eef9";
  ctx.font = "800 11px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ATTITUDE", ax, ay + 34);

  const vs = plane.verticalSpeed * FEET * 60;
  gauge(ctx, W / 2 + 162, H - 66, 42, (vs + 2000) / 4000, "CLIMB",
    `${vs >= 0 ? "+" : ""}${Math.round(vs / 100) * 100}`, "#b6ff8a");
  gauge(ctx, W / 2 + 266, H - 66, 42, plane.crates / 6, "CRATES",
    `${plane.crates}`, "#ffb454");

  // Flaps and brake lamps.
  lamp(ctx, W / 2 - 318, H - 126, "FLAPS", plane.flaps);
  lamp(ctx, W / 2 + 254, H - 126, "BRAKE", plane.brake);
}

function lamp(ctx, x, y, label, lit) {
  ctx.fillStyle = lit ? "#ffd166" : "rgba(120,150,170,0.35)";
  ctx.beginPath();
  ctx.roundRect(x, y, 64, 20, 10);
  ctx.fill();
  ctx.fillStyle = lit ? "#10263a" : "#9fc6da";
  ctx.font = "800 11px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + 32, y + 14);
}

function drawObjectiveMarker(ctx, state, camera) {
  const { objective, plane } = state;
  if (!objective || !camera) return;
  const targetY = objective.kind === "land" ? 90
    : objective.kind === "drop" ? 170 : objective.y;
  const p = camera.project(objective.x, targetY, objective.z);
  const bearing = Math.atan2(objective.x - plane.x, objective.z - plane.z);
  let relative = bearing - plane.heading;
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  if (!p || p.x < 60 || p.x > W - 60 || p.y < 90 || p.y > H - 170) {
    // Edge arrow pointing the way to turn.
    const x = W / 2 + Math.sin(relative) * 430;
    const y = 210 + (1 - Math.cos(relative)) * 60;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(relative);
    ctx.fillStyle = "#7df0c8";
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(15, 14);
    ctx.lineTo(0, 6);
    ctx.lineTo(-15, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }
  const distance = Math.hypot(objective.x - plane.x, objective.z - plane.z);
  ctx.strokeStyle = "rgba(125,240,200,0.9)";
  ctx.lineWidth = 2.4;
  const r = 20 + Math.sin(state.time * 4) * 3;
  ctx.beginPath();
  ctx.moveTo(p.x - r, p.y);
  ctx.lineTo(p.x - r * 0.45, p.y);
  ctx.moveTo(p.x + r * 0.45, p.y);
  ctx.lineTo(p.x + r, p.y);
  ctx.moveTo(p.x, p.y - r);
  ctx.lineTo(p.x, p.y - r * 0.45);
  ctx.moveTo(p.x, p.y + r * 0.45);
  ctx.lineTo(p.x, p.y + r);
  ctx.stroke();
  ctx.fillStyle = "#eafff5";
  ctx.font = "800 14px 'Avenir Next', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(distance > 950 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance)} m`,
    p.x, p.y - r - 8);
}

function drawWarnings(ctx, state) {
  const { plane, paused } = state;
  const warnings = [];
  if (plane.stalled && !plane.onGround) warnings.push(["STALL — NOSE DOWN, POWER UP", "#ff5a5a"]);
  if (plane.fuel < 18) warnings.push(["FUEL LOW — HEAD FOR HOME", "#ffd166"]);
  if (plane.hull < 45) warnings.push(["HULL DAMAGED — LAND GENTLY", "#ff9a5a"]);
  const clearance = plane.y - terrainHeight(plane.x, plane.z);
  if (!plane.onGround && clearance < 55 && plane.verticalSpeed < -4) {
    warnings.push(["SINK RATE — PULL UP", "#ff5a5a"]);
  }
  warnings.forEach(([text, colour], index) => {
    const y = 128 + index * 40;
    ctx.font = "900 19px 'Avenir Next', sans-serif";
    const width = ctx.measureText(text).width + 36;
    ctx.fillStyle = "rgba(60,8,8,0.78)";
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(W / 2 - width / 2, y - 24, width, 36, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.textAlign = "center";
    ctx.fillText(text, W / 2, y);
  });
  if (paused) {
    ctx.fillStyle = "rgba(4,18,30,0.55)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 54px 'Avenir Next', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", W / 2, H / 2 - 8);
    ctx.font = "700 19px 'Avenir Next', sans-serif";
    ctx.fillStyle = "#cfe9f7";
    ctx.fillText("P resume · R restart sortie · C camera · M sound", W / 2, H / 2 + 34);
  }
}
