import { performanceRig, meditate } from "./gesture";
import { T } from "./kit";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { contact } from "./streets";

let cast: GLTF | undefined;
export let botanical: GLTF, horseModel: GLTF;
let picker: GLTF;
const outfits = ["03", "01", "02", "04", "05", "06"].map(
  (n) => "Shiled_Sword_Cloth_" + n,
);
const hair = [
  "Hair_t",
  "Sword_Hair_02",
  "Sword_Hair_04",
  "Sword_Hair_05",
  "Sword_Hair_06",
];
const maps = new Map<string, T.Texture>();
export async function loadCast() {
  const path = "/models/cast/";
  const loader = new T.TextureLoader();
  const [model] = await Promise.all([
    new GLTFLoader().loadAsync(path + "crew.glb"),
    ...["Body", "Face", "Eye", "Squire_Cloth", ...hair, ...outfits].map(
      async (id) => {
        const tex = await loader.loadAsync(path + id + ".jpg");
        tex.flipY = false;
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = 4;
        maps.set(id, tex);
      },
    ),
  ]);
  // The source carries forward travel in the pelvis. Vesper moves the
  // character controller in metres, so only the lateral sway and bob belong here.
  for (const clip of model.animations) {
    clip.tracks = clip.tracks.filter((track) => {
      const joint = track.name.split(".")[0];
      if (joint === "pelvis" && track.name.endsWith("position")) {
        for (let i = 2; i < track.values.length; i += 3) track.values[i] = 0;
      }
      if (
        /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|add_weapon)/.test(
          joint,
        )
      )
        return false;
      return (
        clip.name === "Walk" || clip.name === "Run" || /^Bone_hair/.test(joint)
      );
    });
    clip.resetDuration();
  }
  cast = model;
  [botanical, horseModel, picker] = await Promise.all(
    ["Pomology", "Pearl", "Picker"].map((key) =>
      new GLTFLoader().loadAsync("/models/" + key + ".glb"),
    ),
  );
  const fabric = picker.scene.getObjectByName("Squire_Cloth") as T.SkinnedMesh;
  if (fabric.geometry.attributes.color_1)
    fabric.geometry.setAttribute("color", fabric.geometry.attributes.color_1);
}
// The player always uses the vertex-coloured Picker wardrobe. NPCs keep their variants.
export function actor(index = 0) {
  const field = index === 0;
  const root = new T.Group();
  const mixer = new T.AnimationMixer(root);
  if (cast) {
    const figure = clone(field && picker ? picker.scene : cast.scene);
    root.add(figure);
    const squire = field || index % 4 === 2;
    const face = ["Face_04", "Face_02", "Face_03", "Face_05", "Face_01Re"][
      index % 5
    ];
    figure.traverse((o) => {
      if (o.name.startsWith("Face_")) o.visible = o.name === face;
      if (o.name.startsWith("SwordAndShiled_Cl") || o.name === "Body_Cloth")
        o.visible = !squire;
      if (o.name === "Squire_Cloth" || o.name === "Body_Squire")
        o.visible = squire;
      if (o instanceof T.Mesh) {
        const part = o.material.name;
        const key =
          part === "Shiled_Hair"
            ? hair[index % hair.length]
            : part === "Shiled_Cloth"
              ? outfits[index % 6]
              : part;
        const eye = part === "Eye";
        o.material = new T.MeshStandardMaterial({
          map: field && part === "Squire_Cloth" ? null : maps.get(key),
          vertexColors: field && part === "Squire_Cloth",
          color: eye
            ? 0x7bbfff
            : index > 0 && part === "Squire_Cloth"
              ? [0x9b6149, 0x405969, 0xc08b67, 0x61806d][
                  Math.floor(index / 4) % 4
                ]
              : 0xffffff,
          roughness: eye ? 0.19 : part === "Shiled_Hair" ? 0.43 : 0.64,
          metalness: part === "Shiled_Cloth" ? 0.21 : 0,
          side: T.DoubleSide,
        });
        if (eye) {
          o.material.onBeforeCompile = (
            shader: T.WebGLProgramParametersWithUniforms,
          ) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <map_fragment>",
              `#include <map_fragment>
    float tone=dot(diffuseColor.rgb,vec3(.33));
    diffuseColor.rgb=mix(vec3(.002,.009,.034),vec3(.042,.36,.79),smoothstep(.008,.26,tone));
    diffuseColor.rgb+=smoothstep(.29,.58,tone)*.76;`,
            );
          };
        }
        o.frustumCulled = false;
      }
    });
  }
  const express = index === 0 ? performanceRig(root) : undefined;
  const shadow = new T.Mesh(new T.PlaneGeometry(1.21, 0.86), contact());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.021;
  root.add(shadow);
  const idle =
    cast &&
    mixer
      .clipAction(T.AnimationClip.findByName(cast.animations, "Idle")!)
      .play();
  const walk =
    cast &&
    mixer
      .clipAction(T.AnimationClip.findByName(cast.animations, "Walk")!)
      .play();
  const run =
    cast &&
    mixer
      .clipAction(T.AnimationClip.findByName(cast.animations, "Run")!)
      .play();
  // Express the unarmed pose in the model's bind frame. The two arm
  // skeletons have different local axes, so conjugate each rotation by its bind orientation.
  root.updateMatrixWorld(true);
  function joint(name: string) {
    const bone = root.getObjectByName(name);
    if (!bone) return () => {};
    const rest = bone.quaternion.clone(),
      world = bone.getWorldQuaternion(new T.Quaternion()),
      inverse = world.clone().invert();
    const turn = new T.Quaternion(),
      rot = new T.Euler();
    return (pitch: number, yaw: number, roll: number) => {
      turn.setFromEuler(rot.set(pitch, yaw, roll, "YXZ"));
      bone.quaternion
        .copy(rest)
        .multiply(inverse)
        .multiply(turn)
        .multiply(world);
    };
  }
  const legs = ["l", "r"].flatMap((side, i) =>
    ["thigh", "calf", "foot"].map((part, k) => {
      const bone = root.getObjectByName(part + "_" + side);
      const bind =
        bone?.getWorldQuaternion(new T.Quaternion()) ?? new T.Quaternion();
      return {
        bone,
        bind,
        inverse: bind.clone().invert(),
        rest: new T.Quaternion(),
        i,
        k,
      };
    }),
  );
  const bend = new T.Quaternion(),
    angles = new T.Euler();
  const arms = [1, -1].map((side) => {
    const part = side === 1 ? "l" : "r";
    return {
      side,
      arm: joint("upperarm_" + part),
      elbow: joint("lowerarm_" + part),
      wrist: joint("hand_" + part),
    };
  });
  const head = root.getObjectByName("head"),
    spine = root.getObjectByName("spine_03");
  const skull = new T.Quaternion(),
    chest = new T.Quaternion();
  let adjusted = false;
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
    if (!walk || !idle || !run) return;
    if (adjusted) for (const leg of legs) leg.bone?.quaternion.copy(leg.rest);
    if (adjusted) {
      head?.quaternion.copy(skull);
      spine?.quaternion.copy(chest);
    }
    idle.setEffectiveWeight(1 - walking);
    walk.setEffectiveWeight(walking * (1 - running));
    run.setEffectiveWeight(walking * running);
    // SS_Run begins on the opposite foot. Align its contacts with SS_Walk.
    run.time =
      T.MathUtils.euclideanModulo(phase + 0.5, 1) * run.getClip().duration;
    idle.time = T.MathUtils.euclideanModulo(t, idle.getClip().duration);
    walk.time = T.MathUtils.euclideanModulo(phase, 1) * walk.getClip().duration;
    mixer.update(0);
    const breath = Math.sin(t * 1.9);
    for (const { i, k, bone, rest, inverse, bind } of legs) {
      if (!bone) continue;
      rest.copy(bone.quaternion);
      const pitch = seated
        ? Number(seated) * [-1.5, 1.52, -0.02][k]
        : (i === 0 ? [-0.34, 0.67, 0.28] : [-0.09, 0.27, 0.4])[k] * fly;
      const side = i === 0 ? 1 : -1;
      const roll =
        (1 - walking) * side * (k === 0 ? 0.061 : k === 2 ? -0.061 : 0);
      const yaw = k === 2 ? side * 0.09 * (1 - walking) : 0;
      bend.setFromEuler(angles.set(pitch, yaw, roll));
      bone.quaternion.multiply(inverse).multiply(bend).multiply(bind);
    }
    const swing = Math.cos(phase * Math.PI * 2 + 0.16) * walking;
    for (const { side, arm, elbow, wrist } of arms) {
      arm(
        0.12 +
          running * 0.36 -
          side * swing * (0.39 + 0.34 * running) +
          0.28 * fly +
          breath * 0.015 -
          0.32 * speaking,
        0,
        side * (-0.53 + 0.52 * fly),
      );
      elbow(
        -0.23 -
          speaking * (side === 1 ? 1.05 : 0.42) -
          0.14 * walking -
          0.84 * running -
          0.08 * side * swing,
        0,
        -0.207 * side,
      );
      wrist(0.07, side * 0.05, 0.085 * side);
    }
    if (head) {
      skull.copy(head.quaternion);
      head.rotateZ(-look + 0.014 * breath);
      head.rotateX(0.06 * Math.sin(t * 0.8) * (1 - walking));
    }
    if (spine) {
      chest.copy(spine.quaternion);
      spine.rotateZ(0.014 * breath + 0.05 * walking + 0.09 * running);
      spine.rotateX(0.026 * Math.sin(t * 1.04) * (1 - walking));
    }
    // Sitting uses the resting hands, but the traveller stays alert.
    express?.(t, seated ? 0 : rest, Boolean(seated));
    if (rest > 0.001) meditate(root, t, rest);
    adjusted = true;
  }
  return { root, pose, shadow };
}

export let herd: T.Group | undefined;
export async function loadHerd() {
  herd = (await new GLTFLoader().loadAsync("/models/Herd.glb")).scene;
}
