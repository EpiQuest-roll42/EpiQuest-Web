import {
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { DiceOverlayDie, DieShape } from './diceTypes';
import { dieRestDirection, dieSolid, itemAt } from './diceShapes';
import type { DieFace, DieSolid } from './diceShapes';

export interface DiceColors {
  body: string;
  text: string;
}

export interface DiceScene {
  play(dice: readonly DiceOverlayDie[], colors: DiceColors): Promise<void>;
  stop(): void;
  dispose(): void;
}

const CELL_SIZE = 128;
const UV_MARGIN = 0.96;
const SPACING = 2.7;
const HOLD_MS = 1400;
const FADE_MS = 350;
const DIMMED_OPACITY = 0.4;
const UP = new Vector3(0, 1, 0);
const SCREEN_UP = new Vector3(0, 0, -1);

const LABEL_SIZES: Record<DieShape, number> = {
  d4: 0.2,
  d6: 0.44,
  d8: 0.3,
  d10: 0.28,
  d12: 0.32,
  d20: 0.26,
};

const LABEL_OFFSETS: Partial<Record<DieShape, number>> = { d10: -0.12, d8: -0.08, d20: -0.08 };

interface AtlasLayout {
  columns: number;
  rows: number;
}

interface FaceFrame {
  right: Vector3;
  up: Vector3;
}

interface AnimatedDie {
  mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  start: Vector3;
  end: Vector3;
  height: number;
  finalRotation: Quaternion;
  firstAxis: Vector3;
  secondAxis: Vector3;
  firstSpin: number;
  secondSpin: number;
  delay: number;
  duration: number;
  kept: boolean;
}

function atlasLayout(count: number): AtlasLayout {
  const columns = Math.ceil(Math.sqrt(count));
  return { columns, rows: Math.ceil(count / columns) };
}

function faceFrame(face: DieFace): FaceFrame {
  return { right: new Vector3().crossVectors(face.up, face.normal), up: face.up };
}

function localPoint(face: DieFace, frame: FaceFrame, point: Vector3): [number, number] {
  const offset = new Vector3().subVectors(point, face.centroid);
  return [offset.dot(frame.right) / face.radius, offset.dot(frame.up) / face.radius];
}

function cellUv(index: number, layout: AtlasLayout, [x, y]: [number, number]): [number, number] {
  const column = index % layout.columns;
  const row = Math.floor(index / layout.columns);
  const u = (column + 0.5 + x * 0.5 * UV_MARGIN) / layout.columns;
  const canvasY = (row + 0.5 - y * 0.5 * UV_MARGIN) / layout.rows;
  return [u, 1 - canvasY];
}

const geometries = new Map<DieShape, BufferGeometry>();

function dieGeometry(solid: DieSolid): BufferGeometry {
  const cached = geometries.get(solid.shape);
  if (cached !== undefined) {
    return cached;
  }
  const layout = atlasLayout(solid.faces.length);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  solid.faces.forEach((face, faceIndex) => {
    const frame = faceFrame(face);
    face.corners.forEach((corner, cornerIndex) => {
      const next = itemAt(face.corners, (cornerIndex + 1) % face.corners.length);
      for (const point of [face.centroid, corner, next]) {
        positions.push(point.x, point.y, point.z);
        normals.push(face.normal.x, face.normal.y, face.normal.z);
        uvs.push(...cellUv(faceIndex, layout, localPoint(face, frame, point)));
      }
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeBoundingSphere();
  geometries.set(solid.shape, geometry);
  return geometry;
}

function drawLabel(
  context: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  rotation: number,
  size: number,
) {
  context.save();
  context.translate(x, y);
  context.rotate(rotation);
  const fontSize = label.length > 1 ? size * 0.82 : size;
  context.font = `700 ${fontSize}px Lora, Georgia, serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, 0, 0);
  if (label === '6' || label === '9') {
    const width = context.measureText(label).width;
    context.fillRect(-width / 2, fontSize * 0.42, width, Math.max(2, fontSize * 0.08));
  }
  context.restore();
}

function faceAtlas(solid: DieSolid, labels: readonly string[], colors: DiceColors): CanvasTexture {
  const layout = atlasLayout(solid.faces.length);
  const canvas = document.createElement('canvas');
  canvas.width = layout.columns * CELL_SIZE;
  canvas.height = layout.rows * CELL_SIZE;
  const context = canvas.getContext('2d');
  if (context !== null) {
    context.fillStyle = colors.body;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const half = (CELL_SIZE / 2) * UV_MARGIN;
    const labelSize = LABEL_SIZES[solid.shape] * CELL_SIZE;
    solid.faces.forEach((face, faceIndex) => {
      const frame = faceFrame(face);
      const centerX = ((faceIndex % layout.columns) + 0.5) * CELL_SIZE;
      const centerY = (Math.floor(faceIndex / layout.columns) + 0.5) * CELL_SIZE;
      const toCanvas = ([x, y]: [number, number]): [number, number] => [
        centerX + x * half,
        centerY - y * half,
      ];
      context.save();
      context.globalAlpha = 0.28;
      context.strokeStyle = colors.text;
      context.lineWidth = CELL_SIZE * 0.05;
      context.lineJoin = 'round';
      context.beginPath();
      face.corners.forEach((corner, index) => {
        const [x, y] = toCanvas(localPoint(face, frame, corner));
        if (index === 0) {
          context.moveTo(x, y);
        } else {
          context.lineTo(x, y);
        }
      });
      context.closePath();
      context.stroke();
      context.restore();
      context.fillStyle = colors.text;
      if (solid.labelledCorners) {
        face.corners.forEach((corner, cornerIndex) => {
          const [x, y] = localPoint(face, frame, corner);
          const [canvasX, canvasY] = toCanvas([x * 0.52, y * 0.52]);
          drawLabel(
            context,
            itemAt(labels, itemAt(face.cornerIndices, cornerIndex)),
            canvasX,
            canvasY,
            Math.atan2(x, y),
            labelSize,
          );
        });
      } else {
        const [canvasX, canvasY] = toCanvas([0, LABEL_OFFSETS[solid.shape] ?? 0]);
        drawLabel(context, itemAt(labels, faceIndex), canvasX, canvasY, 0, labelSize);
      }
    });
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function finalRotation(solid: DieSolid, die: DiceOverlayDie): Quaternion {
  const direction = dieRestDirection(solid, die.resultIndex);
  const tilt = new Quaternion().setFromUnitVectors(direction, UP);
  if (solid.labelledCorners) {
    const spin = new Quaternion().setFromAxisAngle(UP, Math.random() * Math.PI * 2);
    return spin.multiply(tilt);
  }
  const faceUp = itemAt(solid.faces, die.resultIndex).up.clone().applyQuaternion(tilt);
  const angle =
    Math.atan2(SCREEN_UP.x, SCREEN_UP.z) -
    Math.atan2(faceUp.x, faceUp.z) +
    (Math.random() - 0.5) * 0.4;
  return new Quaternion().setFromAxisAngle(UP, angle).multiply(tilt);
}

function restHeight(solid: DieSolid, rotation: Quaternion, scale: number): number {
  const lowest = Math.min(
    ...solid.vertices.map((vertex) => vertex.clone().applyQuaternion(rotation).y),
  );
  return -lowest * scale;
}

function randomAxis(): Vector3 {
  return new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
}

function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

export function createDiceScene(canvas: HTMLCanvasElement): DiceScene {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 24, 9);
  camera.lookAt(0, 0, 0);
  scene.add(new AmbientLight(0xffffff, 1.6));
  const light = new DirectionalLight(0xffffff, 2.4);
  light.position.set(-6, 16, 8);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
  scene.add(light);
  const groundGeometry = new PlaneGeometry(80, 80);
  const groundMaterial = new ShadowMaterial({ opacity: 0.22 });
  const ground = new Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  let animated: AnimatedDie[] = [];
  let frame = 0;
  let finish: (() => void) | null = null;

  function clear() {
    cancelAnimationFrame(frame);
    for (const { mesh } of animated) {
      scene.remove(mesh);
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    animated = [];
    renderer.clear();
    canvas.style.opacity = '';
    finish?.();
    finish = null;
  }

  function resize(): { halfWidth: number; halfHeight: number } {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const halfHeight = camera.position.length() * Math.tan((camera.fov * Math.PI) / 360);
    return { halfWidth: halfHeight * camera.aspect, halfHeight };
  }

  function layout(dice: readonly DiceOverlayDie[], halfWidth: number, halfHeight: number) {
    const count = dice.length;
    const columns = Math.min(
      count,
      Math.max(1, Math.round(Math.sqrt(count * (halfWidth / halfHeight)))),
    );
    const rows = Math.ceil(count / columns);
    const scale = Math.min(
      1,
      (halfWidth * 1.5) / (columns * SPACING),
      (halfHeight * 1.1) / (rows * SPACING),
    );
    return dice.map((_, index) => {
      const row = Math.floor(index / columns);
      const inRow = Math.min(columns, count - row * columns);
      const column = index % columns;
      const jitter = () => (Math.random() - 0.5) * 0.5 * scale;
      return {
        scale,
        x: (column - (inRow - 1) / 2) * SPACING * scale + jitter(),
        z: (row - (rows - 1) / 2) * SPACING * scale + jitter(),
      };
    });
  }

  function render(now: number, startedAt: number) {
    let settledAt = 0;
    for (const die of animated) {
      const progress = Math.min(1, Math.max(0, (now - startedAt - die.delay) / die.duration));
      const eased = easeOut(progress);
      die.mesh.position.lerpVectors(die.start, die.end, eased);
      die.mesh.position.y =
        die.end.y + die.height * (1 - progress) ** 2 * Math.abs(Math.cos(Math.PI * 3 * progress));
      die.mesh.quaternion
        .copy(die.finalRotation)
        .multiply(new Quaternion().setFromAxisAngle(die.firstAxis, die.firstSpin * (1 - eased)))
        .multiply(new Quaternion().setFromAxisAngle(die.secondAxis, die.secondSpin * (1 - eased)));
      const doneAt = startedAt + die.delay + die.duration;
      settledAt = Math.max(settledAt, doneAt);
      if (!die.kept && progress === 1) {
        const dimming = Math.min(1, (now - doneAt) / 400);
        die.mesh.material.opacity = 1 - (1 - DIMMED_OPACITY) * dimming;
      }
    }
    const fadeStart = settledAt + HOLD_MS;
    canvas.style.opacity =
      now > fadeStart ? String(Math.max(0, 1 - (now - fadeStart) / FADE_MS)) : '';
    renderer.render(scene, camera);
    if (now > fadeStart + FADE_MS) {
      clear();
      return;
    }
    frame = requestAnimationFrame((time) => render(time, startedAt));
  }

  return {
    play(dice, colors) {
      clear();
      const { halfWidth, halfHeight } = resize();
      const places = layout(dice, halfWidth, halfHeight);
      animated = dice.map((die, index) => {
        const solid = dieSolid(die.shape);
        const material = new MeshStandardMaterial({
          map: faceAtlas(solid, die.labels, colors),
          roughness: 0.45,
          metalness: 0.05,
          transparent: true,
        });
        const mesh = new Mesh(dieGeometry(solid), material);
        const { scale, x, z } = itemAt(places, index);
        mesh.scale.setScalar(scale);
        mesh.castShadow = true;
        scene.add(mesh);
        const rotation = finalRotation(solid, die);
        return {
          mesh,
          start: new Vector3(
            halfWidth * (0.9 + Math.random() * 0.3),
            0,
            halfHeight * (0.5 + Math.random() * 0.4),
          ),
          end: new Vector3(x, restHeight(solid, rotation, scale), z),
          height: 4 + Math.random() * 2,
          finalRotation: rotation,
          firstAxis: randomAxis(),
          secondAxis: randomAxis(),
          firstSpin: Math.PI * 2 * (2.5 + Math.random() * 1.5),
          secondSpin: Math.PI * 2 * (1 + Math.random()),
          delay: index * 60,
          duration: 1500 + Math.random() * 500,
          kept: die.kept,
        };
      });
      return new Promise<void>((resolve) => {
        finish = resolve;
        frame = requestAnimationFrame((time) => render(time, time));
      });
    },
    stop: clear,
    dispose() {
      clear();
      groundGeometry.dispose();
      groundMaterial.dispose();
      renderer.dispose();
    },
  };
}
