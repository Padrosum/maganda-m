// node tools/impact_test.mjs
import assert from "node:assert/strict";
import { motion, recover, resolveImpact } from "../web/src/impact.js";

function vehicle(speed = 20) {
  return { yaw: 0, speed, dir: 1, car: true, spec: { kg: 1500 }, wheelbase: 2.7, impact: motion() };
}

const wall = { nx: 0, nz: 1, ox: 0, oz: -1.6 };
const head = vehicle();
assert.equal(resolveImpact(head, wall).close, 20);
assert.equal(head.speed, 0);
assert.ok(Math.abs(head.impact.vz - 3.2) < 1e-6);
assert.ok(resolveImpact(head, wall).close < 0);
const side = vehicle();
resolveImpact(side, { ...wall, nx: 1, nz: 0 });
assert.equal(side.speed, 20);

function strike(type, offset) {
  const bike = vehicle();
  const npc = { type, x: 0, z: 0, routeYaw: 0, v: 0, len: 4, width: 2, impact: motion() };
  resolveImpact(bike, { ...wall, npc, px: offset, pz: 2, car: [0, 0] });
  return npc;
}
assert.ok(strike("hatch", 0).v > strike("van", 0).v);
assert.equal(strike("sedan", 0).impact.spin, 0);
const m = strike("sedan", .7).impact;
assert.ok(m.spin > 0 && m.brake > 0);
assert.equal(m.spin, -strike("sedan", -.7).impact.spin);
m.vx = 6;
for (let i = 0; i < 300; i++) recover(m, 1 / 60);
assert.ok(Math.abs(m.angle) < .01 && Math.abs(m.x) < .01 && m.brake === 0);
const stopped = vehicle(0);
assert.equal(resolveImpact(stopped, { ...wall, nz: -1, car: [0, -12] }).close, 12);
assert.ok(stopped.speed > 0);
console.log("Çarpışma testleri geçti.");
