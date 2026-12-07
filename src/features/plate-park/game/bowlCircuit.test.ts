import assert from "node:assert/strict";
import { it } from "node:test";
import { BOWLS } from "../world/tray";
import { BowlCircuit } from "./bowlCircuit";

it("rings each bowl on contact and completes a circuit in any order", () => {
  const circuit = new BowlCircuit();
  const order = [2, 5, 1, 4, 3, 0];
  order.forEach((index, i) => {
    const { x, z } = BOWLS[index];
    assert.equal(circuit.enter(x, z, false), undefined);
    assert.deepEqual(circuit.enter(x, z, true), { bowl: index, complete: i === 5 });
    assert.equal(circuit.enter(x, z, true), undefined);
    if (i === 0) {
      circuit.enter(0, 0, true);
      assert.equal(circuit.enter(x, z, true), undefined);
    }
  });
  assert.equal(circuit.laps, 1);
  const last = BOWLS[0];
  assert.equal(circuit.enter(last.x, last.z, true), undefined);
  circuit.enter(0, 0, true);
  assert.equal(circuit.enter(last.x, last.z, true)?.complete, false);
  assert.equal(circuit.visited.size, 1);
  circuit.reset();
  assert.equal(circuit.laps, 0);
  assert.equal(circuit.visited.size, 0);
});
