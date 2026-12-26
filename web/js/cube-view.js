// Draws the cube and handles the pointer: drag a sticker to turn its layer,
// drag anywhere else to look around. Draws only when something changes.
import * as THREE from "../vendor/three.module.min.js";
import { RoundedBoxGeometry } from "../vendor/RoundedBoxGeometry.js";
import { RoomEnvironment } from "../vendor/RoomEnvironment.js";
import { AXIS, FACES, quarters, toMove } from "./engine.js";
import { YAW, frontAt, thetaFor } from "./hold.js";
import { Pieces, turnAngle } from "./pieces.js";

const STICKER = { U: 0xf7f7f3, D: 0xffcf1a, F: 0x0f9d58, B: 0x1256c4, L: 0xff7a12, R: 0xd0182b };
const MUTED = 0x55585c;
const ACCENT = 0xff5a1f;
const INK = 0x17181a;
const FLIP_AXIS = new THREE.Vector3(1, 0, -1).normalize();
const UP = new THREE.Vector3(0, 1, 0);
const FOV = 28;

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function roundedSquare(size, r) {
  const h = size / 2;
  const s = new THREE.Shape();
  s.moveTo(-h + r, -h);
  s.absarc(h - r, -h + r, r, -Math.PI / 2, 0);
  s.absarc(h - r, h - r, r, 0, Math.PI / 2);
  s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI);
  s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function pieceFactory(colour) {
  const body = new RoundedBoxGeometry(0.985, 0.985, 0.985, 4, 0.1);
  const plastic = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.42 });
  const sticker = new THREE.ExtrudeGeometry(roundedSquare(0.8, 0.13), {
    depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012,
    bevelSegments: 2, curveSegments: 6,
  });
  const out = new THREE.Vector3(0, 0, 1);
  return (faces) => {
    const group = new THREE.Group();
    const box = new THREE.Mesh(body, plastic);
    box.castShadow = box.receiveShadow = true;
    group.add(box);
    for (const face of faces) {
      const mesh = new THREE.Mesh(sticker, colour[face]);
      const axis = new THREE.Vector3(...AXIS[face]);
      mesh.quaternion.setFromUnitVectors(out, axis);
      mesh.position.copy(axis).multiplyScalar(0.49);
      mesh.receiveShadow = true;
      mesh.userData.face = face;
      group.add(mesh);
    }
    return group;
  };
}

const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.3 });

export class CubeView {
  /**
   * `area()` returns { top, bottom, width } in CSS pixels: the free part of
   * the stage. `onGrab` is called when a layer is taken, `onTurn(move)` when
   * the visitor has turned it (without it, layers cannot be dragged), `onLook` when another side comes to the front.
   */
  constructor(stage, { area, onGrab, onTurn, onLook }) {
    this.stage = stage;
    this.area = area;
    this.onGrab = onGrab;
    this.onTurn = onTurn;
    this.onLook = onLook;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
    this.queue = [];
    this.active = null; // the turn that is being animated
    this.drag = null;
    this.look = { theta: YAW, phi: 1.09, dTheta: 0, dPhi: 0, goal: null };
    this.flip = { now: 0, goal: 0 };
    this.spin = 0;
    this.frame = 0;

    const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.gl = gl;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.VSMShadowMap;
    stage.append(gl.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    const reflections = () => {
      const pmrem = new THREE.PMREMGenerator(gl);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    };
    reflections();
    // Phones may take the graphics memory away while another app is in front.
    gl.domElement.addEventListener("webglcontextrestored", () => {
      reflections();
      this.draw();
    });
    const sun = new THREE.DirectionalLight(0xfff6e8, 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 });
    sun.shadow.radius = 11;
    sun.shadow.blurSamples = 16;
    sun.shadow.bias = -0.0006;
    const fill = new THREE.DirectionalLight(0xffffff, 0.7);
    this.lights = [[sun, new THREE.Vector3(4, 9, 5)], [fill, new THREE.Vector3(7, 1, 2)]];
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(5.4, 48), new THREE.ShadowMaterial());
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -2.35;
    this.floor.receiveShadow = true;
    this.scene.add(sun, fill, this.floor);

    this.cube = new THREE.Group();
    this.paint = Object.fromEntries(FACES.map((f) => [f, paint(STICKER[f])]));
    this.muted = paint(MUTED);
    this.pieces = new Pieces(pieceFactory(this.paint));
    this.cube.add(...this.pieces.all);
    this.arrow = new THREE.Group();
    this.arrowMove = null;
    this.arrowMaterials = [INK, ACCENT].map((color) =>
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false }));
    this.cube.add(this.arrow);
    this.scene.add(this.cube);

    const dark = matchMedia("(prefers-color-scheme: dark)");
    const theme = () => {
      this.floor.material.opacity = dark.matches ? 0.6 : 0.3;
      this.draw();
    };
    dark.addEventListener("change", theme);
    theme();
    new ResizeObserver(() => this.resize()).observe(stage);
    this.listen(gl.domElement);
    this.resize();
  }

  // ---- Turning -----------------------------------------------------------

  /** Shows the cube after `moves`, at once. */
  show(moves) {
    this.settle();
    this.pieces.reset();
    for (const move of moves) this.pieces.turn(move);
    this.placeArrow();
    this.draw();
  }

  /** Adds a turn to the queue. Resolves when it has been shown. */
  turn(move, ms = 200) {
    return new Promise((done) => {
      this.queue.push({ move, ms, done });
      this.next();
    });
  }

  get idle() {
    return !this.active && !this.queue.length && !this.drag?.face;
  }

  next() {
    if (this.active || this.drag?.face || !this.queue.length) return;
    const { move, ms, done } = this.queue.shift();
    if (this.calm.matches || !ms) {
      this.pieces.turn(move);
      this.finish(done);
      return;
    }
    // The more turns are waiting, the faster they go.
    const time = (ms * (quarters(move) === 2 ? 1.4 : 1)) / (1 + this.queue.length * 0.4);
    this.pieces.begin(move[0]);
    this.active = { from: 0, to: turnAngle(move), time, start: null, ease, done };
    this.placeArrow();
    this.draw();
  }

  finish(done) {
    this.active = null;
    done?.();
    this.next();
    this.placeArrow();
    this.draw();
  }

  /** Completes everything that is still moving or waiting. */
  settle() {
    if (this.drag?.face) this.release(true);
    while (this.active || this.queue.length) {
      if (this.active) {
        const { to, done } = this.active;
        this.pieces.pose(to);
        this.pieces.end();
        this.active = null;
        done?.();
      } else {
        const { move, done } = this.queue.shift();
        this.pieces.turn(move);
        done();
      }
    }
  }

  setFlipped(flipped) {
    this.flip.goal = flipped ? 1 : 0;
    this.draw();
  }

  /** The side that is in front of the visitor, also while the cube moves. */
  get front() {
    return frontAt(this.flip.goal === 1, this.look.goal ?? this.look.theta);
  }

  /** Turns the whole cube so that `front` is in front; `now` without moving. */
  hold(flipped, front, now = false) {
    this.flip.goal = flipped ? 1 : 0;
    this.look.dTheta = this.look.dPhi = 0;
    this.look.goal = thetaFor(flipped, front, this.look.theta);
    if (now) {
      this.look.theta = this.look.goal;
      // Just short of the end, so that the next frame puts everything in place.
      this.flip.now = this.flip.goal - 0.001;
    }
    this.onLook?.();
    this.draw();
  }

  /** Greys out the stickers for which `matters(faces, face)` is false. */
  focus(matters) {
    for (const piece of this.pieces.all) {
      for (const mesh of piece.children) {
        const { face } = mesh.userData;
        if (face) mesh.material = matters(piece.userData.faces, face) ? this.paint[face] : this.muted;
      }
    }
    this.draw();
  }

  celebrate() {
    if (!this.calm.matches) this.spin = 1;
    this.draw();
  }

  // ---- The arrow that shows a turn on the cube ---------------------------

  setArrow(move) {
    this.arrowMove = move;
    this.placeArrow();
    this.draw();
  }

  placeArrow() {
    for (const mesh of this.arrow.children) mesh.geometry.dispose();
    this.arrow.clear();
    if (!this.arrowMove || this.active || this.drag?.face) return;
    this.cube.updateMatrixWorld();
    const move = this.arrowMove;
    const axis = new THREE.Vector3(...AXIS[move[0]]);
    // Centre of the arrow: the side of the layer that is nearest to the eye.
    const front = this.cube.worldToLocal(this.camera.position.clone());
    front.addScaledVector(axis, -front.dot(axis)).normalize();
    const side = axis.clone().cross(front);
    const direction = Math.sign(turnAngle(move));
    const half = quarters(move) === 2 ? 1.02 : 0.7;
    const head = 0.24;
    // The path hugs the layer: a rounded square just outside the stickers.
    const point = (angle, offset, distance) => {
      const p = front.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
      const reach = p.toArray().reduce((sum, v) => sum + Math.abs(v) ** 14, 0) ** (1 / 14);
      return p.multiplyScalar(distance / reach).addScaledVector(axis, 1 + offset);
    };
    const band = (width, headWidth, distance, extra, material) => {
      const points = [];
      const index = [];
      let joined = false;
      const row = (t, w) => {
        if (joined) {
          const k = points.length / 3;
          index.push(k - 2, k - 1, k, k - 1, k + 1, k);
        }
        joined = true;
        points.push(...point(direction * t, -w, distance), ...point(direction * t, w, distance));
      };
      for (let i = 0; i <= 48; i++) row(-half - extra + ((2 * half - head + extra) * i) / 48, width);
      joined = false;
      for (let i = 0; i <= 12; i++) {
        row(half - head - extra + ((head + extra * 2.6) * i) / 12, headWidth * (1 - i / 12));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      g.setIndex(index);
      this.arrow.add(new THREE.Mesh(g, material));
    };
    band(0.17, 0.44, 1.56, 0.02, this.arrowMaterials[0]);
    band(0.12, 0.35, 1.575, 0, this.arrowMaterials[1]);
  }

  // ---- Pointer -----------------------------------------------------------

  listen(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (this.drag || (e.button && e.pointerType === "mouse")) return;
      canvas.setPointerCapture(e.pointerId);
      this.look.dTheta = this.look.dPhi = 0;
      this.drag = {
        id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY,
        hit: this.onTurn ? this.hit(e) : null, face: null, turns: 0,
      };
    });
    canvas.addEventListener("pointermove", (e) => {
      const d = this.drag;
      if (!d) {
        if (e.pointerType === "mouse") canvas.style.cursor = this.onTurn && this.hit(e) ? "pointer" : "grab";
        return;
      }
      if (e.pointerId !== d.id) return;
      if (d.hit) this.dragLayer(e.clientX - d.x, e.clientY - d.y);
      else this.dragLook(e.clientX - d.lastX, e.clientY - d.lastY);
      d.lastX = e.clientX;
      d.lastY = e.clientY;
    });
    const up = (e) => {
      if (e.pointerId !== this.drag?.id) return;
      if (this.drag.face) this.release(false);
      else this.drag = null;
      this.next();
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
  }

  /** Where the pointer meets the cube: a point and the axis of that side. */
  hit(e) {
    const r = this.gl.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    const caster = new THREE.Raycaster();
    caster.setFromCamera(mouse, this.camera);
    this.cube.updateMatrixWorld();
    const ray = caster.ray.applyMatrix4(this.cube.matrixWorld.clone().invert());
    const point = ray.intersectBox(
      new THREE.Box3(new THREE.Vector3().setScalar(-1.5), new THREE.Vector3().setScalar(1.5)),
      new THREE.Vector3());
    if (!point) return null;
    const p = point.toArray();
    const n = p.reduce((best, v, i) => (Math.abs(v) > Math.abs(p[best]) ? i : best), 0);
    return { p, n };
  }

  toScreen(local) {
    const v = this.cube.localToWorld(new THREE.Vector3(...local)).project(this.camera);
    return [(v.x * this.stage.clientWidth) / 2, (-v.y * this.stage.clientHeight) / 2];
  }

  dragLayer(dx, dy) {
    const d = this.drag;
    if (!d.face) {
      if (Math.hypot(dx, dy) < 7) return;
      this.settle();
      const { p, n } = d.hit;
      const here = this.toScreen(p);
      let best = null;
      for (const t of [0, 1, 2]) {
        if (t === n) continue;
        const q = [...p];
        q[t] += 0.5;
        const there = this.toScreen(q);
        const v = [there[0] - here[0], there[1] - here[1]];
        const fit = Math.abs(dx * v[0] + dy * v[1]) / Math.hypot(...v);
        if (!best || fit > best.fit) best = { t, v, fit };
      }
      // The layer turns about the third axis. Middle layers cannot turn on
      // their own in this notation, so the nearer outer layer is taken.
      const a = 3 - n - best.t;
      const outer = p[a] >= 0 ? 1 : -1;
      d.face = FACES.find((f) => AXIS[f][a] === outer);
      const cyclic = (n + 1) % 3 === best.t ? 1 : -1; // sign of axis a x side n
      d.perPixel = best.v.map((x) =>
        (x / (best.v[0] ** 2 + best.v[1] ** 2)) * 0.5 / 1.5 * cyclic * Math.sign(p[n]) * outer);
      this.pieces.begin(d.face);
      this.placeArrow();
      this.onGrab?.();
    }
    d.angle = dx * d.perPixel[0] + dy * d.perPixel[1];
    this.pieces.pose(d.angle);
    this.draw();
  }

  release(now) {
    const { face, angle } = this.drag;
    this.drag = null;
    const turns = angle / (-Math.PI / 2);
    let n = Math.round(turns);
    if (!n && Math.abs(turns) > 0.2) n = Math.sign(turns);
    const move = toMove(face, n);
    const to = n * (-Math.PI / 2);
    if (now) {
      this.pieces.pose(to);
      this.pieces.end();
      if (move) this.onTurn(move);
      return;
    }
    this.active = {
      from: angle, to, time: this.calm.matches ? 1 : 60 + 90 * Math.abs(n - turns), start: null,
      ease: (t) => 1 - (1 - t) ** 3, done: null,
    };
    if (move) this.onTurn(move);
    this.draw();
  }

  dragLook(dx, dy) {
    const k = 5 / Math.min(this.stage.clientWidth, this.stage.clientHeight);
    this.look.dTheta = -dx * k;
    this.look.dPhi = -dy * k;
    this.moveLook(this.look.dTheta, this.look.dPhi);
  }

  moveLook(dTheta, dPhi) {
    const { front } = this;
    this.look.goal = null;
    this.look.theta += dTheta;
    this.look.phi = Math.min(Math.PI - 0.3, Math.max(0.3, this.look.phi + dPhi));
    this.placeCamera();
    this.placeArrow();
    this.draw();
    if (this.front !== front) this.onLook?.();
  }

  // ---- Camera and drawing ------------------------------------------------

  resize() {
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    if (!w || !h) return;
    this.gl.setSize(w, h);
    this.camera.aspect = w / h;
    const { top, bottom, width, units } = this.area();
    const room = Math.max(120, Math.min(bottom - top, width));
    this.distance = (units * h) / room / (2 * Math.tan((FOV * Math.PI) / 360));
    this.camera.setViewOffset(w, h, 0, h / 2 - (top + bottom) / 2, w, h);
    this.placeCamera();
    this.placeArrow();
    this.draw();
  }

  placeCamera() {
    this.camera.position.setFromSphericalCoords(this.distance, this.look.phi, this.look.theta);
    this.camera.lookAt(0, 0, 0);
    // The light comes along, as if the visitor turned the cube in the hand.
    const turned = this.look.theta - YAW;
    for (const [light, place] of this.lights) light.position.copy(place).applyAxisAngle(UP, turned);
    this.scene.environmentRotation.y = turned;
    this.camera.updateMatrixWorld();
  }

  draw() {
    this.frame ||= requestAnimationFrame((t) => this.tick(t));
  }

  tick(now) {
    this.frame = 0;
    let again = false;
    // Share of a movement for one frame, the same speed on every screen.
    const frames = Math.min(6, Math.max(0.2, (now - (this.last ?? now)) / 16.7)) || 1;
    this.last = now;
    const part = (share) => (this.calm.matches ? 1 : 1 - (1 - share) ** frames);
    if (this.active) {
      const a = this.active;
      a.start ??= now;
      const t = Math.min(1, (now - a.start) / a.time);
      this.pieces.pose(a.from + (a.to - a.from) * a.ease(t));
      if (t === 1) {
        this.pieces.end();
        this.finish(a.done);
      } else {
        again = true;
      }
    }
    if (this.flip.now !== this.flip.goal || this.spin) {
      const { flip } = this;
      flip.now += (flip.goal - flip.now) * part(0.09);
      if (Math.abs(flip.goal - flip.now) < 0.002) flip.now = flip.goal;
      this.spin = this.spin > 0.002 ? this.spin * 0.965 ** frames : 0;
      this.cube.rotation.set(0, 0, 0);
      this.cube.rotateOnWorldAxis(FLIP_AXIS, flip.now * Math.PI);
      this.cube.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), this.spin * Math.PI * 2);
      this.placeArrow();
      again = true;
    }
    const { look } = this;
    if (look.goal !== null) {
      look.theta += (look.goal - look.theta) * part(0.12);
      if (Math.abs(look.goal - look.theta) < 0.002) {
        look.theta = look.goal;
        look.goal = null;
      }
      this.placeCamera();
      this.placeArrow();
      again = true;
    }
    if (!this.drag && !this.calm.matches && Math.hypot(look.dTheta, look.dPhi) > 0.0004) {
      look.dTheta *= 0.93;
      look.dPhi *= 0.93;
      this.moveLook(look.dTheta, look.dPhi);
      again = true;
    }
    this.gl.render(this.scene, this.camera);
    if (again) this.draw();
  }
}
