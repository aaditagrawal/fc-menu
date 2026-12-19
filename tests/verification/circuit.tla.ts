import { BowlCircuit } from "../../src/features/plate-park/game/bowlCircuit";
import { BOWLS } from "../../src/features/plate-park/world/tray";

// Start halfway around the tray. Explore all remaining bowl orders, repeated
// landings, airborne passes, a return to the deck and restarting the run.
let circuit = new BowlCircuit();
let started = false;
let seen = 0;

export function start() {
  circuit.reset();
  for (let i = 0; i < 3; i++) circuit.enter(BOWLS[i].x, BOWLS[i].z, true);
  seen = 0;
  started = true;
}

export function enter(index: 3 | 4 | 5, grounded: boolean) {
  if (!started || seen === 7) return;
  const bowl = BOWLS[index];
  circuit.enter(bowl.x, bowl.z, grounded);
  if (grounded) seen |= 1 << (index - 3);
}

export function leave() {
  circuit.enter(0, 0, true);
}

export const oneLapAfterAllSix = () => circuit.laps === (seen === 7 ? 1 : 0);
