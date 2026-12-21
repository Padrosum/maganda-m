import assert from "node:assert/strict";
import { motion } from "../web/src/impact.js";
import { solveContacts, hull, contact } from "../web/src/contacts.js";

function car(x, z, v = 0, yaw = 0) {
  return { type: "sedan", x, z, v, yaw, routeYaw: yaw, len: 4.6, width: 1.9, impact: motion() };
}
function verify(cars) {
  for (let i = 0; i < cars.length; i++) {
    const a = hull(cars[i]);
    assert.ok(Number.isFinite(a.pos.x + a.pos.z));
    for (const b of cars.slice(i + 1)) assert.equal(contact(a, hull(b)), null);
  }
}
const line = Array.from({length: 6}, (_, i) => car(0, 4.73 * i));
line[5].v = 20;
solveContacts(line);
verify(line);
assert.ok(line[0].v > 0);
assert.ok(line[5].v < 20);
const crossing = [car(0, 0), car(2.4, .7, 12, Math.PI / 2)];
solveContacts(crossing);
verify(crossing);
assert.ok(crossing[0].impact.vx < 0);
assert.ok(Math.abs(crossing[0].impact.spin) > 0);
const bike = { spec: { id: "impala", kg: 1650 }, object: { position: {x: 0, z: 0} },
  yaw: .35, slip: .18, dir: 1, speed: 15, wheelbase: 3, radius: 1.05, car: true, impact: motion() };
const jam = [car(0, -4.6), car(0, -9.45), car(-2.3, -2.2, 0, .65)];
assert.ok(solveContacts(jam, bike));
verify([...jam, bike]);
console.log("Zincirleme kaza, kavşak ve drift teması geçti.");
const queue = Array.from({length: 12}, (_, i) => car(0, 4.8 * i));
queue.at(-1).z -= 1;
queue.at(-1).v = 50;
solveContacts(queue);
verify(queue);
console.log("12 araçlık sıkışık kuyruk geçti.");
