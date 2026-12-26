// The 26 pieces of the cube in space, and how they turn. No drawing here, so
// this part can be tested without a screen.
import * as THREE from "../vendor/three.module.min.js";
import { AXIS, FACES, quarters, stickerIndex } from "./engine.js";

const axisVector = (face) => new THREE.Vector3(...AXIS[face]);

/** Angle about the axis that points out of the face; clockwise is negative. */
export const turnAngle = (move) => {
  const n = quarters(move);
  return (-Math.PI / 2) * (n === 3 ? -1 : n);
};

export class Pieces {
  /** `make(faces)` returns the object for a piece with stickers on `faces`. */
  constructor(make = () => new THREE.Object3D()) {
    this.all = [];
    this.moving = null;
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
      const home = new THREE.Vector3(x, y, z);
      const faces = FACES.filter((f) => axisVector(f).dot(home) === 1);
      if (!faces.length) continue;
      const object = make(faces);
      object.userData = { home, faces };
      object.position.copy(home);
      this.all.push(object);
    }
  }

  reset() {
    this.moving = null;
    for (const p of this.all) {
      p.position.copy(p.userData.home);
      p.quaternion.identity();
    }
  }

  /** Takes hold of a layer; `pose` then turns it to any angle. */
  begin(face) {
    const axis = axisVector(face);
    this.moving = {
      axis,
      parts: this.all.filter((p) => p.position.dot(axis) > 0.5)
        .map((p) => ({ p, position: p.position.clone(), rotation: p.quaternion.clone() })),
    };
  }

  pose(angle) {
    const q = new THREE.Quaternion().setFromAxisAngle(this.moving.axis, angle);
    for (const { p, position, rotation } of this.moving.parts) {
      p.position.copy(position).applyQuaternion(q);
      p.quaternion.copy(rotation).premultiply(q);
    }
  }

  /** Lets go. The layer must stand at a multiple of a quarter turn. */
  end() {
    for (const { p } of this.moving.parts) {
      p.position.round();
      p.quaternion.normalize();
    }
    this.moving = null;
  }

  turn(move) {
    this.begin(move[0]);
    this.pose(turnAngle(move));
    this.end();
  }

  /** The 54 colours as they can be seen now, in the order of the engine. */
  colours() {
    const out = Array(54).fill(null);
    for (const p of this.all) {
      for (const face of p.userData.faces) {
        const normal = axisVector(face).applyQuaternion(p.quaternion).round();
        const place = p.position.clone().round();
        out[stickerIndex(place.toArray(), normal.toArray())] = FACES.indexOf(face);
      }
    }
    return out;
  }
}
