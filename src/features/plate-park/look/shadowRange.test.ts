import assert from "node:assert/strict";
import { it } from "node:test";
import * as THREE from "three";
import { patchedChunk } from "./shadowRange";

it("places the tile test inside three's directional PCF filter", () => {
  const chunk = patchedChunk();
  assert.ok(chunk, "three's shadowmap_pars_fragment no longer has the expected PCF layout");
  const pcf = chunk.indexOf("#if defined( SHADOWMAP_TYPE_PCF )");
  const test = chunk.indexOf("sunShadowRange, shadowCoord.xy");
  const taps = chunk.indexOf("shadow = (", test);
  assert.ok(pcf >= 0 && pcf < test && test < taps);
  // Only the 17-tap directional and spot filter changes; the soft and point filters do not.
  assert.equal(chunk.split("sunShadowRange, shadowCoord.xy").length, 2);
  assert.equal(
    chunk
      .replace(/\n\n\t\t\t#if NUM_DIR_LIGHT_SHADOWS == 1[\s\S]*?#endif\n/, "")
      .replace("\n\tuniform sampler2D sunShadowRange;", ""),
    THREE.ShaderChunk.shadowmap_pars_fragment,
  );
});
