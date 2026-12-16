import { boatFlow } from "./boatFlow";
import { transom, yachtScale } from "./yachtDimensions";
import { channelEdge, shore } from "./river";
import { trail } from "./trail";
import { T, V, rng } from "./kit";
import { swellShader, elevation } from "./swell";
import { wrap, radius } from "./habitat";

// A moving finite-difference patch. Shift whole texels to keep old waves
// fixed in habitat coordinates even when the driver reverses or turns.
export function wake(scene: T.Scene, floor: T.ShaderMaterial) {
  const N = 256,
    L = N * N,
    random = rng(563);
  let height = new Float32Array(L),
    velocity = new Float32Array(L),
    foam = new Float32Array(L),
    scratch = new Float32Array(L);
  const data = new Uint8Array(L * 4),
    map = new T.DataTexture(data, N, N);
  map.magFilter = map.minFilter = T.LinearFilter;
  // Dimensionless depth. The shallow-water stencil uses the lesser depth
  // at a face, making flow across the dry boundary exactly zero.
  const edge = floor.uniforms.broad.value ? channelEdge : shore;
  let depth = new Float32Array(L);
  const depthBytes = new Uint8Array(L);
  const shoal = new T.DataTexture(depthBytes, N, N, T.RedFormat);
  shoal.minFilter = shoal.magFilter = T.LinearFilter;
  floor.uniforms.shoal = { value: shoal };
  function profile(x: number, z: number, grid: number, reset: boolean) {
    const dx = x - ox,
      dz = z - oz;
    if (!reset && dx === 0 && dz === 0) return;
    if (!reset) depth = shift(depth, dx, dz);
    const width = grid > 0.1 ? 12 : 1.4;
    const deep = -edge((x + 128) * grid, (z + 128) * grid) > grid * 260 + width;
    if (deep) depth.fill(1);
    else
      for (let row = 0; row < N; row++) {
        const full = reset || row + dz < 0 || row + dz >= N;
        const start = full ? 0 : dx > 0 ? N - dx : 0,
          end = full || dx > 0 ? N : -dx;
        for (let col = start; col < end; col++) {
          const distance = -edge((x + col) * grid, (z + row) * grid);
          depth[row * N + col] = Math.min(1, Math.max(0, distance / width));
        }
      }
    for (let k = 0; k < L; k++) depthBytes[k] = Math.round(255 * depth[k]);
    shoal.needsUpdate = true;
  }
  const patch = new V(1e6, 1e6, 1);
  floor.uniforms.disturbance = { value: map };
  floor.uniforms.wakeArea = { value: patch };
  // Replace a small square of the coarse curved deck with a displaced mesh.
  // It samples the same field as the foam pass, including negative troughs.
  const flow = boatFlow(floor, shoal, patch);
  const far = trail();
  const wash = new T.Vector4(0, 0, 0, 0);
  floor.uniforms.launchWash = { value: wash };
  floor.uniforms.trackMap = { value: far.texture };
  floor.uniforms.trackOrigin = { value: far.origin };
  const active = { value: false };
  floor.uniforms.dynamicPatch = active;
  const original = floor.fragmentShader;
  floor.fragmentShader =
    "uniform bool dynamicPatch;\n" +
    original.replace(
      "float z=q.y;",
      `
 if(dynamicPatch && max(abs(q.x-wakeArea.x-wakeArea.z*.5),abs(q.y-wakeArea.y-wakeArea.z*.5))<.495*wakeArea.z)discard;
 float z=q.y;`,
    );
  const detail = new T.ShaderMaterial({
    uniforms: floor.uniforms,
    fragmentShader: original,
    side: T.DoubleSide,
    vertexShader: `
 ${swellShader}
 uniform bool flowEnabled; uniform sampler2D flowMap; uniform vec2 flowOrigin;
 uniform sampler2D shoal; uniform bool broad; uniform vec3 wakeArea; uniform sampler2D disturbance; uniform float t;
 varying vec2 groundCoord;varying vec3 v;
 void main(){
 groundCoord=wakeArea.xy+uv*wakeArea.z;
 float d=max(abs(uv.x-.5),abs(uv.y-.5));
 float h=texture2D(disturbance,uv).a*2.-1.;
 float height=(h*.42+(broad?swell(groundCoord,t).z:0.))*smoothstep(.0,.21,texture2D(shoal,uv).r)*(1.-smoothstep(.31,.48,d))*min(1.,wakeArea.z/75.);
 if(flowEnabled){
   vec2 local=(groundCoord-flowOrigin)/46.08;
   if(all(lessThan(abs(local-.5),vec2(.5))))height+=texture2D(flowMap,local).a;
 }
 float R=${radius.toFixed(3)},a=groundCoord.y/R;
 v=vec3(groundCoord.x,height+2.*R*pow(abs(sin(a*.5)),2.),(R-height)*sin(a));
 gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
 }`,
  });
  const gridMesh = new T.Mesh(new T.PlaneGeometry(1, 1, 336, 336), detail);
  gridMesh.frustumCulled = false;
  gridMesh.visible = false;
  scene.add(gridMesh);
  const count = 6600;
  const drops = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: `varying vec2 point; varying float mist;
      void main(){
        vec4 v=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        // Project ballistic velocity into the camera plane for short streaks.
        vec2 motion=(mat3(modelViewMatrix)*instanceMatrix[1].xyz).xy;
        float size=instanceMatrix[0].x;
        mist=instanceMatrix[2].z;
        float speed=length(motion);
        vec2 dir=speed>.001?motion/speed:vec2(0.,1.);
        v.xy+=dir*position.y*(size+min(.115,speed*.007))
          +vec2(dir.y,-dir.x)*position.x*size;
        point=position.xy;
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `varying vec2 point; varying float mist;void main(){
        float a=1.-smoothstep(.0,1.,dot(point,point));
        gl_FragColor=vec4(.89,.957,1.,mix(.33,.054,mist)*a*a);
      }`,
      transparent: true,

      depthWrite: false,
    }),
    count,
  );
  scene.add(drops);
  drops.frustumCulled = false;
  drops.count = 0;
  const spray = Array.from({ length: count }, () => ({
    p: new V(),
    v: new V(),
    life: 0,
    mist: false,
    size: 0,
  }));
  let linger = 0,
    cursor = 0,
    cell = 0,
    ox = 0,
    oz = 0,
    clock = 0,
    foot = 0,
    side = 1;
  const tmp = new T.Object3D();
  function shift(a: Float32Array<ArrayBuffer>, x: number, z: number) {
    scratch.fill(0);
    const lo = Math.max(0, -x),
      hi = N - Math.max(x, 0);
    if (lo < hi)
      for (let y = Math.max(0, -z); y < N - Math.max(z, 0); y++) {
        const k = (y + z) * N + x;
        scratch.set(a.subarray(k + lo, k + hi), y * N + lo);
      }
    const out = scratch;
    scratch = a;
    return out;
  }
  function hit(x: number, z: number, strength: number, r: number) {
    const i = Math.round(x / cell) - ox,
      j = Math.round(z / cell) - oz;
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++) {
        const w = 1 - (a * a + b * b) / (r * r);
        if (
          w <= 0 ||
          i + a < 1 ||
          j + b < 1 ||
          i + a >= N - 1 ||
          j + b >= N - 1
        )
          continue;
        const k = (j + b) * N + i + a;
        if (!depth[k]) continue;
        // Balance the boat depression with a raised rim. A negative-only
        // impulse leaves a deep trench when the hull moves slowly.
        velocity[k] -= strength * w * (cell > 0.1 ? 0.115 * (3 * w - 2) : 0.29);
        foam[k] = Math.min(
          1,
          foam[k] + strength * w * (cell > 0.1 ? 0.29 : 0.72),
        );
      }
  }
  function solve() {
    for (let y = 1; y < N - 1; y++)
      for (let k = y * N + 1; k < y * N + N - 1; k++) {
        const d = depth[k],
          h = height[k];
        if (!d) {
          height[k] = velocity[k] = foam[k] = 0;
          continue;
        }
        const flux =
          Math.min(d, depth[k - 1]) * (height[k - 1] - h) +
          Math.min(d, depth[k + 1]) * (height[k + 1] - h) +
          Math.min(d, depth[k - N]) * (height[k - N] - h) +
          Math.min(d, depth[k + N]) * (height[k + N] - h);
        const x = k % N;
        const sponge = Math.min(
          1,
          Math.min(x, y, N - 1 - x, N - 1 - y) * 0.08333,
        );
        velocity[k] =
          (velocity[k] + 0.31 * flux - h * 0.006) * (0.91 + 0.053 * d) * sponge;
        if (d < 0.32)
          foam[k] = Math.min(
            1,
            foam[k] + Math.abs(velocity[k]) * (0.32 - d) * 0.72,
          );
      }
    for (let k = N; k < L - N; k++) {
      height[k] = (height[k] + velocity[k]) * 0.994;
      foam[k] *= cell > 0.1 ? 0.981 : 0.948;
    }
  }
  function burst(
    x: number,
    z: number,
    dx: number,
    dz: number,
    intensity: number,
    boat: boolean,
  ) {
    const d = spray[cursor++ % count],
      s = boat ? intensity : 0.52 * intensity;
    d.life = 1;
    d.mist = boat && cursor % 5 === 0;
    d.p.set(x, 0.045 + (boat ? elevation(x, z, seaTime) : 0), z);
    d.v.set(
      dx * s + (random() - 0.5) * 2 * s,
      (1.1 + random() * (boat ? 2.94 : 4.9)) * s,
      dz * s + (random() - 0.5) * 2 * s,
    );
    d.size = (0.014 + random() ** 2 * (boat ? 0.031 : 0.077)) * s;
  }
  let seaTime = 0;
  const last = new V();
  return {
    gridMesh,
    dispose() {
      flow.dispose();
      map.dispose();
      shoal.dispose();
      far.texture.dispose();
    },
    step(
      renderer: T.WebGLRenderer,
      p: T.Vector3,
      t: number,
      dt: number,
      boat: boolean,
      yaw: number,
      speed: number,
      wet: boolean,
      impact = 0,
    ) {
      wash.set(p.x, p.z, yaw, boat ? Math.max(0, speed) : 0);
      seaTime = t;
      if (!boat) {
        far.clear();
        flow.reset();
      }
      linger = boat || wet ? 2 : Math.max(0, linger - dt);
      active.value = gridMesh.visible = linger > 0;
      if (!active.value) {
        cell = 0;
        patch.set(1e6, 1e6, 1);
        drops.count = 0;
        return;
      }
      const grid = boat ? 0.36 : 0.075,
        x = Math.floor(p.x / grid) - 128,
        z = Math.floor(p.z / grid) - 128;
      const reset =
        cell !== grid || Math.abs(x - ox) > 90 || Math.abs(z - oz) > 90;
      profile(x, z, grid, reset);
      if (reset) {
        flow.reset();
        height.fill(0);
        velocity.fill(0);
        foam.fill(0);
        far.clear();
        last.copy(p);
        for (const d of spray) d.life = 0;
        foot = clock = 0;
      } else if (ox !== x || oz !== z) {
        height = shift(height, x - ox, z - oz);
        velocity = shift(velocity, x - ox, z - oz);
        foam = shift(foam, x - ox, z - oz);
      }
      if (boat) far.step(p, t, yaw, speed);
      ox = x;
      oz = z;
      cell = grid;
      patch.set(ox * cell, oz * cell, N * cell);
      const dx = -Math.sin(yaw),
        dz = -Math.cos(yaw),
        fast = Math.min(1, Math.abs(speed) / (300 / 3.6)),
        power = Math.min(1, Math.abs(speed) / 14) * 0.39 + 0.97 * fast,
        plane = T.MathUtils.smoothstep(speed, 7, 28),
        contact =
          speed > 0
            ? (3.4 - plane * (5.75 + fast * 1.54)) * yachtScale
            : -5.4 * yachtScale;
      clock += Math.min(0.12, dt);
      const steps = Math.floor(clock * 40);
      for (let j = 1; j <= steps; j++) {
        clock -= 0.025;
        const a = last.clone().lerp(p, j / steps);
        if (boat)
          flow.step(
            renderer,
            a,
            yaw,
            speed,
            power,
            contact,
            impact,
            t - (steps - j) * 0.025,
          );
        if (boat && power > 0.01) {
          for (const sign of [-1, 1]) {
            const u = -dz * sign,
              v = dx * sign;
            const bx = a.x + dx * contact + u * 1.39,
              bz = a.z + dz * contact + v * 1.39;
            hit(bx, bz, power * (0.46 + impact * 0.71), 3);
            // Paired divergent crests and submerged propeller jets.
            const dir = Math.sign(speed);
            for (let i = 0; i < 4; i++) {
              const span = 1.45 + (0.41 + 0.46 * fast) * i;
              const along = contact - dir * 1.18 * i;
              hit(
                a.x + along * dx + span * u,
                a.z + along * dz + span * v,
                power * (0.24 + 0.26 * fast),
                3,
              );
            }
            hit(
              a.x - transom * dx + u,
              a.z - transom * dz + v,
              power * (1.1 + 0.8 * fast),
              3 + Math.floor(fast * 3),
            );
            for (
              let n = 0;
              n < Math.floor((49 + 24 * fast + 22 * impact) * power);
              n++
            ) {
              const aft = random() < 0.27;
              // Distribute each burst across the distance swept by the stern
              // within a fixed step, so fast wakes do not form dotted lines.
              const back = (random() * Math.min(0.12, dt) * speed) / steps;
              const lateral = random() * 0.58 - 0.22;
              burst(
                (aft ? a.x - transom * dx + u : bx) - back * dx + lateral * u,
                (aft ? a.z - transom * dz + v : bz) - back * dz + lateral * v,
                u * (aft ? 2 + fast * 2 : 5.3 + fast * 2.4) +
                  dx * (aft ? -5 - fast * 6 : speed * 0.51),
                v * (aft ? 2 + fast * 2 : 5.3 + fast * 2.4) +
                  dz * (aft ? -5 - fast * 6 : speed * 0.51),
                power * (aft ? 0.92 + 0.25 * impact : 0.91 + 0.39 * impact),
                true,
              );
            }
          }
        } else if (wet && !boat) {
          const motion = p.distanceTo(last) / steps;
          foot += motion;
          if (foot > 0.56) {
            foot = 0;
            side = -side;
            const k = Math.min(1, 0.42 + motion * 6);
            const stride = Math.max(0.001, p.distanceTo(last));
            const fx = a.x + (side * 0.12 * (p.z - last.z)) / stride;
            const fz = a.z - (side * 0.12 * (p.x - last.x)) / stride;
            hit(fx, fz, k, 4);
            for (let i = 0; i < 42; i++) {
              const angle = random() * 6.28;
              burst(fx, fz, 3 * Math.sin(angle), 3 * Math.cos(angle), k, false);
            }
          }
        }
        solve();
      }
      if (steps) last.copy(p);
      if (boat && steps) {
        // Whitecaps travel with gusts, separate from propeller spray.
        const gust = Math.max(0, Math.sin(t * 1.49 + 0.52));
        for (let i = 0; i < steps * 2 * gust; i++) {
          const x = p.x + dx * 18 + (random() - 0.5) * 35,
            z = p.z + dz * 18 + (random() - 0.5) * 35;
          if (edge(x, z) > -0.75) continue;
          hit(x, z, 0.25 * gust, 3);
          for (let k = 0; k < 7; k++)
            burst(x + random() * 0.7, z, 4.5, 1, 0.31 * gust, true);
        }
      }
      drops.count = 0;
      for (const d of spray)
        if (d.life) {
          d.v.y -= dt * 9.81;
          d.p.addScaledVector(d.v, dt);
          if (d.p.y < (boat ? elevation(d.p.x, d.p.z, t) : 0)) {
            d.life = 0;
            hit(d.p.x, d.p.z, 0.07, 2);
            continue;
          }
          tmp.position.copy(d.p);
          wrap(tmp.position);

          // Billboards only need the translation column. Pack radius, motion
          // and the low-opacity spray envelope into the remaining columns.
          const mist = d.mist;
          const width = mist ? d.size * 6 : d.size;
          tmp.matrix.set(
            width,
            boat ? d.v.x : 0,
            0,
            tmp.position.x,
            0,
            boat ? d.v.y : 0,
            0,
            tmp.position.y,
            0,
            boat ? d.v.z : 0,
            mist ? 1 : 0,
            tmp.position.z,
            0,
            0,
            0,
            1,
          );
          drops.setMatrixAt(drops.count++, tmp.matrix);
        }
      drops.instanceMatrix.needsUpdate = true;
      for (let k = N; k < L - N; k++) {
        data[k * 4] = T.MathUtils.clamp(
          128 + 135 * (height[k - 1] - height[k + 1]),
          0,
          255,
        );
        data[k * 4 + 1] = T.MathUtils.clamp(
          128 + 135 * (height[k - N] - height[k + N]),
          0,
          255,
        );
        data[k * 4 + 2] = 255 * foam[k];
        data[k * 4 + 3] = 128 + 116 * Math.tanh(height[k] * 0.55);
      }
      map.needsUpdate = true;
    },
  };
}
