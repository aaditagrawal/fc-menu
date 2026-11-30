import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Point = readonly [number, number, number];
const compact =
  globalThis.navigator?.hardwareConcurrency > 0 && globalThis.navigator.hardwareConcurrency <= 4;

type Contour = readonly [height: number, radiusX: number, radiusZ: number, centreZ?: number];

// Each rigid piece of the bicycle or rider is one vertex-coloured draw call.
export class RiderParts {
  private pieces: T.BufferGeometry[] = [];
  constructor(private readonly material: T.Material) {}

  private add(geometry: T.BufferGeometry, color: string) {
    for (const key of Object.keys(geometry.attributes)) {
      if (key !== "position" && key !== "normal") geometry.deleteAttribute(key);
    }
    const count = geometry.getAttribute("position").count;
    // Keep the shared vertices of tyres, spokes and clothing for both render passes.
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
    const tint = new T.Color(color);
    const colors = new Uint8Array(count * 3);
    const rgb = [tint.r, tint.g, tint.b].map((channel) => Math.round(channel * 255));
    for (let i = 0; i < colors.length; i += 3) colors.set(rgb, i);
    geometry.setAttribute("color", new T.BufferAttribute(colors, 3, true));
    this.pieces.push(geometry);
  }

  ellipsoid(at: Point, size: Point, color: string, tilt = 0) {
    const small = Math.max(...size) < 0.1;
    const sides = small ? (compact ? 8 : 12) : compact ? 16 : 20;
    const g = new T.SphereGeometry(1, sides, Math.max(5, Math.round(sides * 0.6)));
    g.scale(...size)
      .rotateX(tilt)
      .translate(...at);
    this.add(g, color);
  }

  block(at: Point, size: Point, radius: number, color: string, tilt = 0) {
    const g = new RoundedBoxGeometry(...size, 1, radius);
    g.rotateX(tilt).translate(...at);
    this.add(g, color);
  }

  rod(a: Point, b: Point, r: number, color: string, endRadius = r) {
    const start = new T.Vector3(...a);
    const end = new T.Vector3(...b);
    const dir = end.clone().sub(start);
    const g = new T.CylinderGeometry(endRadius, r, dir.length(), r < 0.016 ? 6 : compact ? 9 : 12);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
    );
    g.translate(...start.lerp(end, 0.5).toArray());
    this.add(g, color);
  }

  curve(points: Point[], radius: number, color: string) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    this.add(new T.TubeGeometry(path, points.length * 3, radius, 6, false), color);
  }

  hoop(at: Point, radius: number, thickness: number, color: string, arc = Math.PI * 2, turn = 0) {
    const ring = new T.TorusGeometry(
      radius,
      thickness,
      compact ? 7 : 9,
      Math.max(12, Math.ceil(((compact ? 36 : 48) * arc) / (Math.PI * 2))),
      arc,
    );
    ring
      .rotateZ(turn)
      .rotateY(Math.PI / 2)
      .translate(...at);
    this.add(ring, color);
  }

  // Elliptical sections allow a shoelast, ribcage or jaw to shift forward at each height.
  profile(sections: readonly Contour[], color: string, dx = 0) {
    const sides = compact ? 18 : 24;
    const vertices: number[] = [];
    const indices: number[] = [];
    for (const [y, rx, rz, z = 0] of sections) {
      for (let j = 0; j < sides; j++) {
        const a = (j * Math.PI * 2) / sides;
        vertices.push(dx + Math.cos(a) * rx, y, z + Math.sin(a) * rz);
      }
    }
    for (let i = 0; i < sections.length - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides);
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
    for (let i = 1; i < sides - 1; i++) {
      const last = (sections.length - 1) * sides;
      indices.push(0, i, i + 1, last, last + i + 1, last + i);
    }
    const g = new T.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.computeVertexNormals();
    this.add(g, color);
  }

  finish(parent: T.Object3D) {
    const geometry = mergeGeometries(this.pieces);
    for (const g of this.pieces) g.dispose();
    this.pieces = [];
    const mesh = new T.Mesh(geometry, this.material);
    parent.add(mesh);
    return mesh;
  }
}
