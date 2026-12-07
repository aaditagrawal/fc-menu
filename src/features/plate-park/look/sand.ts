import * as THREE from "three";

// The plate and letterforms follow the monogram on the restaurant's masthead:
// https://theindiankitchenmanipal.com/assets/images/logo.png
function kitchenStamp() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(4, 4);
  ctx.translate(-3, -1);
  ctx.fillStyle = "white";
  ctx.fillRect(3, 1, 64, 64);

  ctx.beginPath();
  ctx.arc(35, 33.8, 21.7, 0, Math.PI * 2);
  ctx.fillStyle = "#c9b5a2";
  ctx.fill();
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = "#a58e79";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(35, 33.8, 16, 0, Math.PI * 2);
  ctx.lineWidth = 0.64;
  ctx.strokeStyle = "#ac9784";
  ctx.stroke();

  const gold = new Path2D(
    "M35.9 15.2 Q34.9 17.5 33.9 18.8 L33.9 34.0 L39.6 33.7 L39.6 45.9 Q39.5 49.2 35.5 52.2 Q37.2 49.7 37.2 46.0 L37.2 35.8 L34 36 L34 41.8 Q34.6 43.3 36.1 44.1 L34.7 46.5 L30.8 43.5 L30.8 19.1 Z M35 26.8 L37.3 24.7 L40.1 29.8 L38.3 31.3 Z",
  );
  const letters = new Path2D(
    "M13.4 6.1 H35.0 V8.6 H27.3 V61.4 H24.7 V8.6 H13.4 Z M36 6.1 H57.1 V8.6 H46.9 V59.2 H57.1 V61.4 H36 V59.2 H44.3 V8.6 H36 Z",
  );
  ctx.save();
  ctx.translate(0.22, 0.37);
  ctx.fillStyle = "#e6dfd3";
  ctx.fill(letters);
  ctx.restore();
  ctx.fillStyle = "#96816a";
  ctx.fill(letters);
  ctx.fillStyle = "#efe7d8";
  ctx.fill(gold);

  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 2;
  return map;
}

export function beachSand(stamped = true) {
  const material = new THREE.MeshLambertMaterial({ color: "#e5c69f", side: THREE.DoubleSide });
  if (!stamped) return material;
  const stamp = kitchenStamp();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.kitchenStamp = { value: stamp };
    shader.vertexShader =
      "varying vec2 stampUV;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstampUV = vec2((position.x+16.)/13.5, -(position.z+37.)/13.5) + .5;",
      );
    shader.fragmentShader =
      "varying vec2 stampUV; uniform sampler2D kitchenStamp;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
       if (all(greaterThan(stampUV,vec2(0.))) && all(lessThan(stampUV,vec2(1.)))) {
         diffuseColor.rgb *= texture2D(kitchenStamp, stampUV).rgb;
       }`,
      );
  };
  material.addEventListener("dispose", () => stamp.dispose());
  return material;
}
