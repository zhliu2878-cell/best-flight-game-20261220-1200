// Flight model: throttle, lift, stall, coordinated turns, wind and
// the difference between a landing and a very sudden stop.
import { terrainHeight, nearRunway, isWater } from "./world.js";

export const KNOTS = 1.94384;
export const FEET = 3.28084;

export function makeAircraft(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading * Math.PI / 180,
    pitch: 0, roll: 0,
    speed: start.speed,
    throttle: 0.62,
    verticalSpeed: 0,
    fuel: 100, hull: 100,
    flaps: false, brake: false, onGround: false,
    stalled: false, crashed: false, splashed: false,
    crates: 6, propAngle: 0, buffet: 0,
  };
}

export function stallSpeed(plane) {
  return plane.flaps ? 27 : 34;
}

export function stepFlight(plane, controls, weather, dt, time) {
  if (plane.crashed) return "crashed";
  const gust = weather === "storm"
    ? Math.sin(time * 0.9) * 5 + Math.sin(time * 2.7 + 1.3) * 3.4
    : weather === "breeze" ? Math.sin(time * 0.6) * 1.8 : 0;
  const wind = weather === "storm" ? 15 : weather === "breeze" ? 7 : 2;

  plane.throttle = clamp(plane.throttle + controls.throttle * dt * 0.55, 0, 1);
  plane.propAngle += dt * (4 + plane.throttle * 46);

  if (plane.onGround) return stepOnGround(plane, controls, dt);

  const targetRoll = controls.bank * 0.92;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4);
  plane.pitch = clamp(plane.pitch + controls.pitch * dt * 0.55, -0.62, 0.55);
  if (controls.pitch === 0) plane.pitch *= Math.pow(0.35, dt);

  const lift = plane.speed / stallSpeed(plane);
  plane.stalled = lift < 1.04;
  plane.buffet = plane.stalled ? Math.min(1, plane.buffet + dt * 3) : Math.max(0, plane.buffet - dt * 2);
  if (plane.stalled) plane.pitch = Math.max(-0.5, plane.pitch - dt * 0.5);

  const turnRate = Math.tan(plane.roll) * 9.81 / Math.max(28, plane.speed)
    + controls.rudder * 0.16;
  plane.heading += turnRate * dt;

  const thrust = plane.throttle * 15.5;
  const drag = 0.0016 * plane.speed * plane.speed
    + (plane.flaps ? 1.7 : 0) + Math.abs(plane.roll) * 1.1;
  const gravityAlongPath = -Math.sin(plane.pitch) * 9.81;
  plane.speed = clamp(plane.speed + (thrust - drag + gravityAlongPath) * dt, 8, 118);

  const climb = Math.sin(plane.pitch) * plane.speed
    - (plane.stalled ? 7.5 : 0) - Math.max(0, 1 - lift) * 9;
  plane.verticalSpeed = climb + gust * 0.32;

  const forward = Math.cos(plane.pitch) * plane.speed;
  plane.x += (Math.sin(plane.heading) * forward + wind * 0.42) * dt;
  plane.z += (Math.cos(plane.heading) * forward - wind * 0.18) * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.fuel = Math.max(0, plane.fuel - dt * (0.09 + plane.throttle * 0.34));
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  return touchGround(plane);
}

function stepOnGround(plane, controls, dt) {
  plane.roll *= Math.pow(0.02, dt);
  plane.pitch = clamp(plane.pitch + controls.pitch * dt * 0.4, -0.05, 0.42);
  const accel = plane.throttle * 11 - 0.004 * plane.speed * plane.speed
    - (plane.brake ? 7 : 0.6);
  plane.speed = Math.max(0, plane.speed + accel * dt);
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.verticalSpeed = 0;
  plane.fuel = Math.max(0, plane.fuel - dt * plane.throttle * 0.5);
  const ground = Math.max(terrainHeight(plane.x, plane.z), 1.2);
  plane.y = ground + 3.2;
  if (plane.speed > stallSpeed(plane) + 7 && plane.pitch > 0.16) {
    plane.onGround = false;
    plane.y += 4;
    return "takeoff";
  }
  if (plane.speed < 0.6 && plane.throttle < 0.08) return "stopped";
  return "rolling";
}

function touchGround(plane) {
  const ground = terrainHeight(plane.x, plane.z);
  const floor = Math.max(ground, 0.4);
  if (plane.y > floor + 3.2) return "flying";
  const gentle = plane.verticalSpeed > -6.5;
  const slowEnough = plane.speed < 58;
  const wingsLevel = Math.abs(plane.roll) < 0.42;
  if (nearRunway(plane.x, plane.z, 26) && gentle && wingsLevel) {
    plane.y = floor + 3.2;
    plane.onGround = true;
    plane.pitch = Math.min(plane.pitch, 0.06);
    return "landed-strip";
  }
  if (isWater(plane.x, plane.z) && gentle && slowEnough && wingsLevel) {
    plane.y = 3.4;
    plane.onGround = true;
    plane.splashed = true;
    return "landed-water";
  }
  const impact = Math.abs(plane.verticalSpeed) + plane.speed * 0.32;
  plane.hull = Math.max(0, plane.hull - impact * 2.4);
  plane.crashed = true;
  plane.y = floor + 2.4;
  plane.speed = 0;
  return "crashed";
}

export function dropCrate(plane) {
  if (plane.crates <= 0 || plane.onGround) return null;
  plane.crates -= 1;
  return {
    x: plane.x, y: plane.y - 3, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.82,
    vz: Math.cos(plane.heading) * plane.speed * 0.82,
    vy: Math.min(0, plane.verticalSpeed),
    landed: false, scored: false, sway: Math.random() * 6.28,
  };
}

export function stepCrate(crate, wind, dt, time) {
  if (crate.landed) return;
  crate.vy = Math.max(-12, crate.vy - 22 * dt);
  crate.vx += (wind * 0.55 - crate.vx) * dt * 0.85;
  crate.vz += (-wind * 0.2 - crate.vz) * dt * 0.85;
  crate.x += (crate.vx + Math.sin(time * 1.7 + crate.sway) * 1.6) * dt;
  crate.z += crate.vz * dt;
  crate.y += crate.vy * dt;
  const ground = Math.max(terrainHeight(crate.x, crate.z), 0.5);
  if (crate.y <= ground + 1) {
    crate.y = ground + 1;
    crate.landed = true;
  }
}

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}
