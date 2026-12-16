import { blade, grassMaterial } from "./blades";
import { strideRig } from "./stride";
import { Lock } from "./hair-dynamics";
import { groom } from "./groom";
import { T, V, group, mesh, rng, ball, lit, time } from "./kit";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { horseModel } from "./cast";
import { contact } from "./streets";

import { reins, rideGaze } from "./gesture";
function aim(
  root: T.Object3D,
  name: string,
  child: string,
  target: T.Vector3,
  blend = 1,
) {
  const joint = root.getObjectByName(name),
    end = root.getObjectByName(child);
  if (!joint || !end) return;
  const origin = joint.getWorldPosition(new V());
  const dir = end.getWorldPosition(new V()).sub(origin).normalize();
  const rot = new T.Quaternion()
    .setFromUnitVectors(dir, target.clone().sub(origin).normalize())
    .multiply(joint.getWorldQuaternion(new T.Quaternion()));
  joint.quaternion.slerp(
    joint.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(rot),
    blend,
  );
}
export function mountHorse(scene: T.Object3D) {
  const root = group(scene),
    horse = clone(horseModel.scene);
  root.add(horse);
  horse.scale.setScalar(0.462);
  horse.traverse((obj) => {
    if (!(obj instanceof T.SkinnedMesh) || obj.material.name !== "Main") return;
    // Pearl.glb Main boundary, ordered along the original tail socket.
    // Reuse its skin weights, winding the closing strip against the rim.
    const rim = [
      32, 4933, 4932, 4931, 761, 3479, 3480, 3481, 122, 3997, 3996, 3995, 491,
      3677, 3678, 3679, 770, 6653, 6654, 6655, 767, 6887, 6888, 6889, 494, 1357,
      1356, 1355, 493, 2909, 2910, 2911, 579, 6844, 6843, 6842, 763, 4205, 4206,
      4207,
    ];
    obj.geometry = obj.geometry.clone();
    const triangles = Array.from(obj.geometry.index!.array);
    for (let lo = 0, hi = rim.length - 1; lo + 1 < hi; ) {
      triangles.push(rim[lo], rim[hi], rim[++lo]);
      if (lo + 1 < hi) triangles.push(rim[lo], rim[hi], rim[--hi]);
    }
    obj.geometry.setIndex(triangles);
    const mat = (obj.material = obj.material.clone());
    mat.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms) => {
      shader.vertexShader =
        "varying vec3 coat;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncoat=position*46.2;",
        );
      shader.fragmentShader =
        `varying vec3 coat;
      float grain(vec3 p){
       p=fract(p*.1031);p+=dot(p,p.zyx+33.33);
       return fract((p.x+p.y)*p.z);
      }
      float fibres(vec3 p){
       vec3 f=fract(p),i=floor(p);
       f=f*f*(3.-2.*f);
       return mix(mix(mix(grain(i),grain(i+vec3(1,0,0)),f.x),mix(grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)),f.x),f.y),
         mix(mix(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),f.x),mix(grain(i+vec3(0,1,1)),grain(i+vec3(1)),f.x),f.y),f.z);
      }
    ` +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
       float fleck=fibres(coat*30.);
       float fur=fibres(coat*vec3(211.,189.,62.));
       diffuseColor.rgb*=vec3(.905,.97,1.05)*(.85+.13*fleck+.135*fur);
    `,
        );
    };
  });
  const flow = groom(root, horse);
  const shadow = mesh(
    root,
    new T.PlaneGeometry(1.56, 3.2),
    contact(),
    0,
    0.042,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
  const mixer = new T.AnimationMixer(horse);
  const stride = strideRig(horse, root);
  const clips = ["Idle", "Gallop"].map((name) => {
    const source = horseModel.animations.find((a) =>
      a.name.endsWith("|" + name),
    )!;
    if (name === "Idle") return mixer.clipAction(source).play();
    // Keep the rigged ears clear of the mane at speed. Blend the imported
    // rotations toward the bind pose once, without accumulating per-frame drift.
    const gallop = source.clone();
    const key = new T.Quaternion();
    for (const track of gallop.tracks) {
      if (!/^Ear[1-4][LR]\.quaternion$/.test(track.name)) continue;
      const rest = horse.getObjectByName(track.name.split(".")[0])!.quaternion;
      for (let i = 0; i < track.values.length; i += 4)
        key
          .fromArray(track.values, i)
          .slerp(rest, 0.72)
          .toArray(track.values, i);
    }
    return mixer.clipAction(gallop).play();
  });

  const saddle = group(root);
  const tack = lit(0x3e2016, 0, 0.64),
    piping = lit(0xbc9156, 0.55, 0.34);
  const leather = lit(0x6b3822, 0, 0.56);
  function cord(
    parent: T.Group,
    points: T.Vector3[],
    width: number,
    mat = tack,
  ) {
    return mesh(
      parent,
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 32, width, 7),
      mat,
    );
  }
  // A folded saddle pad with bound edges and a raised cantle.
  const cloth = new T.PlaneGeometry(0.99, 0.75, 40, 32);
  const verts = cloth.attributes.position;
  for (let i = 0; i < verts.count; i++) {
    const u = verts.getX(i) * 3.48,
      z = verts.getY(i);
    verts.setXYZ(
      i,
      0.319 * Math.sin(u),
      0.348 * Math.cos(u) - 0.342 + 0.06 * Math.pow(z / 0.375, 2),
      z * (1 - 0.09 * u * u),
    );
  }
  cloth.computeVertexNormals();
  const pad = lit(0x233840, 0, 0.87);
  pad.side = T.DoubleSide;
  mesh(saddle, cloth, pad);
  ball(saddle, leather, 0, 0.019, 0, 0.2, 0.049, 0.325);
  ball(saddle, tack, 0, 0.059, -0.264, 0.21, 0.065, 0.074).rotation.x = 0.42;
  const bridle = group(root);
  const rings: T.Object3D[] = [];
  for (const side of [-1, 1]) {
    const at = (x: number, y: number, z: number) => new V(side * x, y, z);
    cord(
      saddle,
      [
        at(0.317, -0.333, -0.27),
        at(0.32, -0.391, 0.0),
        at(0.317, -0.333, 0.27),
      ],
      0.006,
      piping,
    );
    ball(
      saddle,
      leather,
      0.238 * side,
      -0.155,
      0.07,
      0.061,
      0.236,
      0.205,
    ).rotation.z = 0.47 * side;
    cord(
      saddle,
      [at(0.1, 0.048, 0.05), at(0.32, -0.223, 0.122), at(0.351, -0.505, 0.094)],
      0.014,
    );
    const stirrup = mesh(
      saddle,
      new T.TorusGeometry(0.084, 0.008, 8, 28),
      piping,
      0.351 * side,
      -0.572,
      0.094,
    );
    stirrup.rotation.y = Math.PI / 2;
    // Pearl already has a pair of skinned ears. Only the tack attaches here.
    const bit = at(0.103, 1.698, 1.466);
    cord(
      bridle,
      [at(0, 2.073, 1.14), at(0.131, 1.99, 1.181), at(0.158, 1.87, 1.246), bit],
      0.012,
    );
    cord(bridle, [bit, at(0.082, 1.733, 1.488), at(0, 1.778, 1.51)], 0.013);
    cord(bridle, [bit, at(0.068, 1.634, 1.436), at(0, 1.61, 1.432)], 0.009);
    const ring = mesh(
      bridle,
      new T.TorusGeometry(0.035, 0.006, 8, 24),
      piping,
      bit.x,
      bit.y,
      bit.z,
    );
    ring.rotation.y = Math.PI / 2;
    rings.push(ring);
    ball(bridle, piping, 0.153 * side, 1.9, 1.223, 0.011, 0.021, 0.021);
  }
  horse.getObjectByName("Head")!.attach(bridle);
  const straps = [-1, 1].map((sign) => {
    const geom = new T.TubeGeometry(
      new T.LineCurve3(new V(), new V(0, 0, 1)),
      14,
      0.009,
      6,
    );
    const m = mesh(root, geom, tack);
    m.frustumCulled = false;
    return { sign, m };
  });
  const hairSim = [
    new Lock(5, 0.46, 1),
    new Lock(5, 0.45, 2.36),
    new Lock(5, 0.45, -0.5),
  ];
  const ears = ["Ear1L", "Ear1R"]
    .map((name) => horse.getObjectByName(name))
    .map((bone) => ({ bone, base: bone?.quaternion.clone() }));
  const torso = horse.getObjectByName("Torso2")!;
  root.visible = false;
  return {
    root,
    pose(
      person: T.Group,
      t: number,
      phase: number,
      amount: number,
      wind = amount,
      pitch = 0,
    ) {
      root.visible = true;
      root.position.copy(person.position);
      root.rotation.set(pitch, person.rotation.y, 0, "YXZ");
      clips[0].setEffectiveWeight(1 - amount);
      clips[1].setEffectiveWeight(amount);
      clips[0].time = t % clips[0].getClip().duration;
      clips[1].time = (phase % 1) * clips[1].getClip().duration;
      stride.restore();
      for (const { bone, base } of ears)
        if (bone && base) bone.quaternion.copy(base);
      mixer.update(0);
      ears.forEach(({ bone, base }, i) => {
        if (!bone || !base) return;
        base.copy(bone.quaternion);
        const twitch = Math.pow(
          Math.max(0, Math.cos(t * (1.68 + i * 0.42) + i * 2.4)),
          36,
        );
        bone.rotateZ(
          (i ? 1 : -1) *
            (0.185 * twitch + 0.032 * Math.sin(t * 2.8 + i)) *
            (1 - 0.68 * amount),
        );
      });
      stride.apply(phase, amount);
      flow(t, phase, wind);
      const seat = root.worldToLocal(torso.getWorldPosition(new V()));
      seat.y += 0.316;
      seat.z -= 0.24;
      saddle.position.copy(seat);
      saddle.position.z += 0.253;
      // Keep the actual skinned hip centre over the saddle through pitch,
      // breathing and changes of gait. The spine compensates for the grade.
      const lean = amount * (0.13 + 0.056 * Math.sin(phase * 6.283 - 1.1));
      person.rotation.x = 0.105 + 0.12 * amount + lean + pitch * 0.38;
      const hips = person
        .getObjectByName("thigh_l")!
        .getWorldPosition(new V())
        .lerp(
          person.getObjectByName("thigh_r")!.getWorldPosition(new V()),
          0.5,
        );
      const anchor = saddle.localToWorld(
        new V(
          0,
          0.149 + amount * (0.027 + 0.026 * Math.sin(phase * 6.283 - 0.68)),
          -0.035 + 0.045 * amount,
        ),
      );
      person.position.add(anchor.sub(hips));
      rideGaze(person, t, amount, phase);
      // Bend each lock downwind in rider space, delaying the tips.
      for (const [strand, side] of [
        ["B", 0],
        ["B_L_", 1],
        ["B_R_", -1],
      ] as const) {
        if (!person.getObjectByName("Bone_hair_" + strand + "01")) continue;
        const start = person
          .getObjectByName("Bone_hair_" + strand + "01")!
          .getWorldPosition(new V());
        const guide = hairSim[side === 0 ? 0 : side > 0 ? 1 : 2].step(
          root.worldToLocal(start),
          t,
          wind,
          "rider",
          side,
        );
        for (let i = 1; i <= 5; i++) {
          const name = "Bone_hair_" + strand;
          const joint = person.getObjectByName(name + "0" + i)!;
          const tip =
            name + (i === 5 ? (side ? "End" : "_End") : "0" + (i + 1));
          const dir = guide[i]
            .clone()
            .sub(guide[i - 1])
            .normalize()
            .applyQuaternion(root.quaternion);
          aim(
            person,
            joint.name,
            tip,
            joint.getWorldPosition(new V()).add(dir),
          );
        }
      }

      for (const side of [1, -1]) {
        const s = side === 1 ? "l" : "r";
        const target = (x: number, y: number, z: number) =>
          root.localToWorld(seat.clone().add(new V(side * x, y, z)));
        aim(person, "thigh_" + s, "calf_" + s, target(0.324, -0.165, 0.478));
        aim(person, "calf_" + s, "foot_" + s, target(0.349, -0.585, 0.247));
        const ankle = person
          .getObjectByName("foot_" + s)!
          .getWorldPosition(new V());
        aim(
          person,
          "foot_" + s,
          "ball_" + s,
          ankle.add(
            new V(side * 0.018, -0.044, 0.15).applyQuaternion(root.quaternion),
          ),
        );
        const follow = amount * Math.sin(phase * 6.283 - 0.45);
        const finger = root.worldToLocal(
          reins(
            person,
            side,
            target(
              0.164,
              0.26 + 0.018 * follow,
              0.415 + lean * 0.55 + 0.031 * follow,
            ),
            amount,
          ),
        );
        const end = root.worldToLocal(
          rings[side === 1 ? 1 : 0].getWorldPosition(new V()),
        );
        const mid = finger.clone().lerp(end, 0.5);
        mid.y -= 0.125 - amount * 0.067 + 0.018 * follow;
        mid.x += 0.075 * side;
        const strap = straps.find((v) => v.sign === side)!.m;
        const geo = new T.TubeGeometry(
          new T.QuadraticBezierCurve3(finger, mid, end),
          14,
          0.009,
          6,
        );
        strap.geometry.dispose();
        strap.geometry = geo;
      }
    },
  };
}
export function lowClouds(scene: T.Object3D) {
  const g = group(scene),
    random = rng(763);
  const maps = [0, 1, 2].map((i) => {
    const m = new T.TextureLoader().load("/models/mist" + i + ".png");
    m.colorSpace = T.SRGBColorSpace;
    return m;
  });
  for (let i = 0; i < 47; i++) {
    const angle = i * 2.4,
      dist = 140 + random() * 226,
      x = Math.cos(angle) * dist - 85,
      z = i >= 36 ? 320 + random() * 90 : Math.sin(angle) * dist - 27,
      y = 28 + random() * 49;
    const size = 65 + random() * 88;
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: maps[i % 3],
        transparent: true,
        depthWrite: false,
        opacity: 0.84,
        fog: false,
      }),
    );
    sprite.position.set(x, y, z);
    const speed = 0.68 + y * 0.004;
    sprite.onBeforeRender = () => {
      const drift =
        ((((time.value * speed + x / 3.1 + 170) % 340) + 340) % 340) - 170;
      sprite.position.set(
        3.1 * drift,
        y + 1.7 * Math.sin(time.value * 0.055 + i),
        z + 1.34 * (drift - x / 3.1),
      );
      sprite.material.opacity =
        0.46 * (1 - T.MathUtils.smoothstep(Math.abs(drift), 110, 165));
      sprite.updateMatrixWorld();
    };
    sprite.frustumCulled = false;
    sprite.scale.set(size, size * (0.22 + 0.12 * random()), 1);
    g.add(sprite);
  }
  return g;
}
export function meadowRun(scene: T.Object3D) {
  const g = group(scene),
    rand = rng(4819);
  const geo = new T.PlaneGeometry(160, 240, 80, 120);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const wave = 0.4 + 0.17 * Math.cos(x * 0.47 + z * 0.18) + rand() * 0.3;
    p.setY(
      i,
      -0.018 +
        Math.max(0, Math.abs(x) - 6) *
          (0.09 * Math.sin(z * 0.077 + x * 0.05) + 0.03),
    );
    colors.push(0.14 + wave * 0.19, 0.19 + wave * 0.18, 0.028 + 0.04 * wave);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  mesh(
    g,
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    0,
    0,
    88,
  );
  const inst = new T.InstancedMesh(blade(), grassMaterial(), 182000);
  const bloom = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.024, 0),
    new T.MeshStandardMaterial({ roughness: 0.93 }),
    6300,
  );
  const temp = new T.Object3D();
  for (let i = 0; i < inst.count; i++) {
    const x = (rand() - 0.5) * 25,
      z = rand() * 193 - 5,
      h = 0.052 + 0.235 * rand() ** 2;
    const y =
      Math.max(0, Math.abs(x) - 6) *
      (0.09 * Math.sin((z - 88) * 0.077 + x * 0.05) + 0.03);
    temp.position.set(x, y - 0.02, z);
    temp.rotation.y = rand() * 6.28;
    temp.scale.set(1, h, 1);
    temp.updateMatrix();
    inst.setMatrixAt(i, temp.matrix);
    inst.setColorAt(
      i,
      new T.Color(i % 3 ? 0xaacc4b : 0xded471).multiplyScalar(
        0.48 + rand() * 0.54,
      ),
    );
    if (i < bloom.count) {
      temp.position.y += h;
      temp.scale.set(1, 0.53, 1);
      temp.updateMatrix();
      bloom.setMatrixAt(i, temp.matrix);
      bloom.setColorAt(i, new T.Color(i % 4 ? 0xfff5d8 : 0xffb315));
    }
  }
  g.add(inst, bloom);
  return g;
}
