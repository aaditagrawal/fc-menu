import assert from "node:assert/strict";
import { it } from "node:test";
import * as THREE from "three";
import { Rider } from "./physics";
import { wake } from "./wake";

it("gives the particle cloud its colour attribute before the first burst", () => {
  const effects = wake();
  const cloud = effects.root.children.find(
    (child): child is THREE.InstancedMesh =>
      child instanceof THREE.InstancedMesh && child.material instanceof THREE.MeshBasicMaterial,
  );
  assert.ok(cloud);
  // The program three compiles at boot already includes per-instance colour,
  // so the first landing never swaps the material onto a new program.
  const colours = cloud.instanceColor;
  assert.ok(colours);
  assert.equal(cloud.count, 0);
  const rider = new Rider();
  rider.respawn();
  effects.burst(rider, 6);
  effects.update(rider, 1 / 60);
  assert.ok(cloud.count > 0);
  assert.equal(cloud.instanceColor, colours);
  effects.dispose();
});
