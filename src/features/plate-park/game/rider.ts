import type { RidePose } from "./ridePose";
import * as T from "three";
import { heightAt, plateAt } from "../world/surface";
import { propTopAt, type Rider } from "./physics";
import { AXLE, BB_Y, BB_Z, CRANK, PEDAL_X, WHEELBASE, buildBmx } from "./bmx";
import { buildCyclist } from "./cyclist";

export function buildRider() {
  const root = new T.Group(),
    heading = new T.Group(),
    bike = new T.Group();
  root.add(heading);
  heading.add(bike);
  // Lean and hop about the combined centre of mass. Steering happens about the headset.
  bike.position.y = -0.85;
  heading.position.y = 0.85;
  heading.rotation.order = "YXZ";
  const finish = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.66,
    metalness: 0.1,
  });
  const clothing = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  const lamp = new T.MeshBasicMaterial({ vertexColors: true });
  const bmx = buildBmx(bike, finish, lamp);
  const animate = buildCyclist(bike, clothing);

  const up = new T.Vector3(0, 1, 0),
    n = new T.Vector3(),
    q = new T.Quaternion();
  const targets = [new T.Vector3(), new T.Vector3()];
  let cadence = 0,
    wheelRotation = 0,
    tuck = 0,
    bikePitch = 0,
    tableRoll = 0,
    tableSide = 1,
    grabbing = false;
  function update(r: Rider, dt: number, push: number, pose: RidePose = r, snap = false) {
    const { x, y, z, heading: yaw, lean } = pose;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const airborne = !r.grounded && !r.rail;
    const terrain = heightAt(x, z);
    const floor = Math.max(terrain, propTopAt(x, z, y));
    const contact = r.rail ? 0 : 1 - T.MathUtils.smoothstep(y - floor, 0.035, 0.65);
    let support = y - (r.rail ? AXLE : 0);
    q.identity();
    // Flat prop tops support the bike even when a wheel overhangs their edge.
    if (contact > 0 && floor === terrain) {
      const half = WHEELBASE * 0.5;
      function wheelSupport(px: number, pz: number) {
        const h = heightAt(px, pz);
        return Math.abs(h - floor) > 2.5 && plateAt(x, z) !== plateAt(px, pz) ? floor : h;
      }
      const front = wheelSupport(x + sin * half, z - cos * half);
      const rear = wheelSupport(x - sin * half, z + cos * half);
      const width = 0.58;
      const left = wheelSupport(x - cos * width * 0.5, z - sin * width * 0.5);
      const right = wheelSupport(x + cos * width * 0.5, z + sin * width * 0.5);
      const forwardSlope = T.MathUtils.clamp((front - rear) / WHEELBASE, -2.4, 2.4) * contact;
      const crossSlope = T.MathUtils.clamp((left - right) / width, -2.4, 2.4) * contact;
      n.set(
        crossSlope * cos - forwardSlope * sin,
        1,
        crossSlope * sin + forwardSlope * cos,
      ).normalize();
      q.setFromUnitVectors(up, n);
      support += contact * T.MathUtils.clamp((front + rear) * 0.5 - y, 0, 0.5);
    }
    const pegOffset = r.rail ? 0.165 : 0;
    root.position.set(
      x + (r.rail?.outside?.[0] ?? cos) * pegOffset,
      support + 0.025,
      z + (r.rail?.outside?.[1] ?? sin) * pegOffset,
    );
    // Short losses of tyre contact on the curved lip should not move the rotation pivot.
    heading.position.y = r.rail ? 0 : (1 - contact) * 0.85;
    bike.position.y = -heading.position.y;
    root.quaternion.slerp(q, snap ? 1 : 1 - Math.exp(-19 * dt));
    const tabletop = r.grab && airborne ? 1 : 0;
    const compression =
      (airborne ? 1 - contact : 0) * 0.52 + r.charge * 1.48 + tabletop * 0.32 + r.squash * 1.32;
    tuck += (compression - tuck) * (snap ? 1 : 1 - Math.exp(-18 * dt));
    heading.rotation.y = -yaw;
    const pitch = airborne
      ? (1 - contact) * T.MathUtils.clamp(r.vy * 0.029, -0.34, 0.46)
      : -0.07 * r.squash;
    bikePitch += (pitch - bikePitch) * (snap ? 1 : 1 - Math.exp(-19 * dt));
    const spinPhase = r.backflip * r.backflip * (3 - 2 * r.backflip);
    heading.rotation.x = bikePitch + spinPhase * Math.PI * 2;
    if (tabletop && !grabbing) tableSide = lean < 0 ? -1 : 1;
    grabbing = Boolean(tabletop);
    tableRoll += (tabletop * tableSide * 0.87 - tableRoll) * (snap ? 1 : 1 - Math.exp(-12 * dt));
    heading.rotation.z = -lean * 0.41 + tableRoll;
    const steer = -lean * 0.28;
    const spin = r.flip > 0 ? 1 - T.MathUtils.clamp(r.flip / 0.42, 0, 1) : 0;
    const easedSpin = spin * spin * (3 - 2 * spin);
    bmx.fork.rotation.y = steer + easedSpin * Math.PI * 2;
    const release = spin > 0 ? Math.min(1, Math.sin(Math.PI * spin) * 5) : 0;
    if (r.grounded && !r.rail && push > -0.25)
      cadence =
        (cadence - dt * Math.min(9.2, r.speed * 0.5 + Math.max(0, push) * 0.8)) % (Math.PI * 2);
    wheelRotation = (wheelRotation - (r.speed / AXLE) * dt) % (Math.PI * 2);
    bmx.rearWheel.rotation.x = wheelRotation;
    bmx.frontWheel.rotation.x = wheelRotation;
    bmx.spindle.rotation.x = cadence;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      targets[i].set(
        s * PEDAL_X,
        BB_Y - s * Math.sin(cadence) * CRANK,
        BB_Z + s * Math.cos(cadence) * CRANK,
      );
      bmx.pedals[i].position.copy(targets[i]);
    }
    animate(cadence, targets, steer, easedSpin, release, lean, tuck, airborne, tabletop);
  }
  return {
    root,
    update,
    dispose() {
      root.traverse((node) => {
        if (node instanceof T.Mesh) node.geometry.dispose();
      });
      finish.dispose();
      lamp.dispose();
      clothing.dispose();
    },
  };
}
