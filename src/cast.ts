import { T, group, mesh, lit } from "./kit";
import { performanceRig, meditate } from "./gesture";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { contact } from "./streets";

export let botanical: GLTF, horseModel: GLTF;
export async function loadCast() {
  const loader = new GLTFLoader();
  [botanical, horseModel] = await Promise.all(
    ["Pomology", "Pearl"].map((id) =>
      loader.loadAsync("/models/" + id + ".glb"),
    ),
  );
}

// A jointed field suit. Dimensions and all control targets are in metres.
const shell = new T.SphereGeometry(1, 20, 14),
  low = new T.SphereGeometry(1, 10, 8);
const fabric = lit(0x182e41, 0.16, 0.69),
  seam = lit(0x364957, 0.38, 0.42),
  copper = lit(0xe99045, 0.5, 0.32);
const glass = new T.MeshPhysicalMaterial({
  color: 0x142c49,
  metalness: 0.8,
  roughness: 0.15,
  clearcoat: 1,
});
const coats = [0xffefd3, 0xc75439, 0x6f9fa0, 0xd4aa59, 0x8694af, 0x739a7b].map(
  (c) => lit(c, 0.12, 0.55),
);
export function actor(index = 0) {
  const root = new T.Group(),
    coat = coats[index % coats.length];
  function joint(parent: T.Group, name: string, x: number, y: number, z = 0) {
    const node = group(parent, x, y, z);
    node.name = name;
    return node;
  }
  function part(
    parent: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = mesh(parent, index ? low : shell, m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  const hip = joint(root, "pelvis", 0, 0.92);
  const torso = joint(hip, "spine_03", 0, 0.13);
  const head = joint(torso, "head", 0, 0.46);
  part(hip, fabric, 0, 0.015, 0, 0.185, 0.15, 0.135);
  part(torso, coat, 0, 0.135, 0, 0.22, 0.275, 0.149);
  part(torso, seam, 0, -0.032, 0, 0.202, 0.069, 0.146);
  part(torso, copper, 0, 0.225, 0, 0.209, 0.045, 0.15);
  part(torso, fabric, 0, 0.335, 0, 0.134, 0.09, 0.117);
  part(head, coat, 0, 0.073, 0, 0.16, 0.18, 0.156);
  part(head, copper, 0, 0.069, 0.056, 0.154, 0.138, 0.132);
  part(head, glass, 0, 0.069, 0.062, 0.151, 0.128, 0.139);
  if (!index) {
    part(torso, seam, 0, 0.147, -0.128, 0.14, 0.186, 0.083);
    part(torso, copper, 0, 0.168, -0.178, 0.101, 0.127, 0.041);
    part(torso, fabric, 0, 0.168, -0.201, 0.107, 0.028, 0.022);
  }
  const limbs = [1, -1].map((side) => {
    const suffix = side === 1 ? "_l" : "_r";
    const leg = joint(hip, "thigh" + suffix, side * 0.094, 0);
    const calf = joint(leg, "calf" + suffix, 0, -0.421);
    const foot = joint(calf, "foot" + suffix, 0, -0.404);
    joint(foot, "ball" + suffix, 0, -0.055, 0.125);
    part(leg, fabric, 0, -0.194, 0, 0.098, 0.279, 0.108);
    part(calf, seam, 0, -0.185, 0, 0.083, 0.258, 0.09);
    part(foot, fabric, 0, -0.022, 0.042, 0.09, 0.082, 0.153);
    const arm = joint(torso, "upperarm" + suffix, 0.213 * side, 0.269);
    const elbow = joint(arm, "lowerarm" + suffix, 0, -0.294);
    const wrist = joint(elbow, "hand" + suffix, 0, -0.263);
    part(arm, coat, 0, -0.106, 0, 0.088, 0.213, 0.092);
    part(elbow, fabric, 0, -0.115, 0, 0.07, 0.173, 0.076);
    part(wrist, seam, 0, -0.055, 0, 0.046, 0.091, 0.062);
    if (!index) {
      part(head, seam, 0.15 * side, 0.057, 0, 0.023, 0.068, 0.066);
      part(head, copper, 0.165 * side, 0.057, 0, 0.013, 0.044, 0.043);
      part(elbow, copper, 0, -0.207, 0, 0.066, 0.033, 0.066);
      part(leg, coat, 0, -0.39, 0.062, 0.078, 0.087, 0.054);
    }
    const fingers: T.Group[] = [];
    for (const [i, name] of [
      "thumb",
      "index",
      "middle",
      "ring",
      "pinky",
    ].entries()) {
      let parent = wrist;
      for (let j = 1; j <= 3; j++) {
        parent = joint(
          parent,
          name + "_0" + j + suffix,
          j === 1 && i === 0 ? -side * 0.046 : 0,
          j === 1 ? -0.072 : -0.025,
          j === 1 ? 0.066 - i * 0.024 : 0,
        );
        fingers.push(parent);
      }
    }
    return { side, leg, calf, foot, arm, elbow, wrist, fingers };
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(1.21, 0.86), contact());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.021;
  root.add(shadow);
  const express = index === 0 ? performanceRig(root) : undefined;
  function pose(
    t: number,
    walking = 0,
    phase = 0,
    look = 0,
    fly = 0,
    running = 0,
    rest = 0,
    seated: boolean | number = false,
    speaking = 0,
  ) {
    const seat = Number(seated),
      cycle = phase * Math.PI * 2,
      breath = Math.sin(t * 1.9);
    hip.position.y =
      0.92 - 0.075 * walking * Math.cos(cycle) ** 2 + 0.004 * breath;
    torso.rotation.set(
      0.06 * walking + 0.13 * running,
      -0.085 * walking * Math.cos(cycle),
      0.012 * breath,
    );
    head.rotation.set(look + 0.024 * breath, 0.08 * Math.sin(t * 0.76), 0);
    for (const { side, leg, calf, foot, arm, elbow, wrist, fingers } of limbs) {
      const swing = side * walking * Math.cos(cycle);
      const bend =
        walking * Math.max(0, side * Math.sin(cycle)) * (0.69 + 0.55 * running);
      leg.rotation.set(
        -1.5 * seat -
          swing * (0.49 + 0.22 * running) -
          0.32 * fly -
          0.21 * bend,
        0,
        side * 0.04,
      );
      calf.rotation.set(1.52 * seat + bend + 0.5 * fly, 0, 0);
      foot.rotation.set(-0.17 * bend, side * 0.07, 0);
      arm.rotation.set(
        swing * (0.43 + 0.2 * running) - 0.22 * speaking,
        0,
        side * (0.13 + fly * 1.11),
      );
      elbow.rotation.set(-0.14 - 0.58 * running - 0.72 * speaking, 0, 0);
      wrist.rotation.set(0, 0, 0);
      for (const f of fingers) f.quaternion.identity();
    }
    express?.(t, seat ? 0 : rest, !!seat);
    if (rest > 0.001) meditate(root, t, rest);
  }
  return { root, pose, shadow };
}
export let herd: T.Group | undefined;
export async function loadHerd() {
  herd = (await new GLTFLoader().loadAsync("/models/Herd.glb")).scene;
}
