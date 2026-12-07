import { causewayAt } from "../world/beachRoutes";
import { TRAY } from "../world/tray";
import type { Vector3 } from "three";
import { heightAt, trayInset } from "../world/surface";

// Constrain the actual eased camera position. Its path around a turn can cross a different
// bowl wall than the desired boom. Preserve camera height when a vertical tray edge blocks it.
export function clearCameraBoom(x: number, y: number, z: number, eye: Vector3) {
  const dx = eye.x - x,
    dz = eye.z - z;
  const distance = Math.hypot(dx, dz);
  const chaseFromBeach = trayInset(x, z) < 0 && y < TRAY.rimHeight && !causewayAt(x, z);
  const segments = Math.max(1, Math.ceil(distance / 0.36));
  // Test down to the wheel hubs. A ray to the torso can clear the rim while
  // the same rim still cuts across the lower half of the bike.
  const sightY = y - 0.67;
  let rise = Math.max(1, eye.y - sightY);
  const maxRise = Math.max(8.5, rise);
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const px = x + dx * t,
      pz = z + dz * t;
    const floor = heightAt(px, pz);
    const requiredRise = (floor + 0.17 + 0.35 * t - sightY) / t;
    // The rolled bead projects past the rideable sheet. Keep the whole
    // camera on the beach side while the bike is below that outer edge.
    if (requiredRise > maxRise || (chaseFromBeach && trayInset(px, pz) > -0.48)) {
      const safe = Math.max(0, (i - 1) / segments - 0.22 / Math.max(distance, 0.22));
      eye.x = x + dx * safe;
      eye.z = z + dz * safe;
      break;
    }
    rise = Math.max(rise, requiredRise);
  }
  eye.y = sightY + rise;
}
