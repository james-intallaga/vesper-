import { prologue } from "./prologue";
import { T, mesh, rng, noise, time } from "./kit";
import { contact } from "./streets";
import { actor } from "./cast";
import { goldenHair } from "./strands";
import { flowingHair } from "./groom";
import { prepareModels } from "./workshop";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

const vertexShader = `varying vec2 st; varying vec3 pos;
void main(){ st=uv; pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

function twilight(scene: T.Scene) {
  return mesh(
    scene,
    new T.SphereGeometry(180, 64, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        clock: time,
        orbit: { value: 0 },
        transit: { value: 0 },
        aspect: { value: innerWidth / innerHeight },
      },
      vertexShader,
      fragmentShader:
        noise +
        `
    varying vec3 pos; uniform float clock,aspect,orbit,transit;
    void main(){
      vec3 d=normalize(pos);
      if(orbit>0.){
        // The broadside shot looks across the sunlit limb. Cloud layers
        // pass at different speeds as the last sunlight slips below it.
        vec2 q=vec2(orbit==1.?-d.z:d.x,d.y);
        float limb=q.y+.035+.11*transit+(.18+.22*transit)*q.x*q.x;
        float sunDist=length(q-vec2(-.32,.055-.37*transit));
        float daylight=1.-smoothstep(.2,.82,transit);
        vec2 cell=q*173.;
        float seed=hash(floor(cell));
        vec2 star=fract(cell)-.5;
        vec3 space=vec3(.002,.004,.014)+step(.949,seed)*exp(-83.*dot(star,star))*(.3+.65*seed);
        float haze=exp(-abs(limb)*15.);
        vec3 col=space;
        if(limb<0.){
          vec2 uv=vec2(q.x*7.+transit*4.,sqrt(-limb)*17.);
          float ocean=fb(uv*.66);
          float clouds=fb(uv+fb(uv*.61)+vec2(transit*.87,0.));
          clouds=smoothstep(.36,.79,clouds+.21*(fb(uv*6.)-.5));
          vec3 earth=mix(vec3(.004,.021,.077),vec3(.12,.28,.45),ocean*ocean);
          earth=mix(earth,vec3(.62,.73,.82),clouds);
          col=earth*(.055+.94*daylight*exp(-1.8*abs(q.x+.32)));
        }
        col+=vec3(.022,.15,.47)*haze+vec3(.33,.71,1.)*exp(-abs(limb)*103.);
        col+=daylight*vec3(1.,.34,.085)*(haze*exp(-3.*abs(q.x+.32))*2.+2.8*exp(-sunDist*11.));
        col+=vec3(1.,.9,.65)*smoothstep(-.004,.003,limb)*(1.-smoothstep(.018,.02,sunDist));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        return;
      }
      vec2 p=d.xy;
      float h=max(0.,p.y);
      float glow=exp(-5.*abs(p.x-.07));
      vec3 c=mix(vec3(.84,.36,.28),vec3(.08,.136,.26),smoothstep(.0,.22,h));
      c=mix(c,vec3(.008,.018,.064),smoothstep(.13,.36,h));
      c+=vec3(.8,.29,.09)*glow*exp(-11.*h);
      vec2 q=vec2(p.x*4.+clock*.002,h*32.);
      float cloud=fb(q+fb(q*1.6));
      c=mix(c,vec3(.083,.071,.15)+vec3(.37,.11,.036)*exp(-14.*h),smoothstep(.46,.79,cloud)*.74);
      vec2 star=p*184.;
      float id=hash(floor(star));
      c+=smoothstep(.12,.29,h)*step(.939,id)*exp(-95.*dot(fract(star)-.5,fract(star)-.5))*(.65+.35*sin(clock+id*965.));
      vec2 m=p-vec2(aspect<1.?.079:.146,aspect<1.?.18:.21);
      c+=vec3(1.,.81,.56)*(.14*exp(-length(m)*25.)+
        (1.-smoothstep(.018,.019,length(m)))*smoothstep(.018,.019,length(m-vec2(-.006,.004))));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
}

function landscape(scene: T.Group) {
  const rand = rng(729),
    terrain = new ImprovedNoise();
  const tex = (name: string, n: number) => {
    const t = new T.TextureLoader().load("/coast/" + name + ".jpg");
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(n, n);
    if (name.endsWith("Diffuse")) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const stone = new T.MeshStandardMaterial({
    map: tex("coast_land_rocks_01_Diffuse", 1),
    normalMap: tex("coast_land_rocks_01_nor_gl", 1),
    roughness: 0.98,
  });
  // Offset successive ridgelines so the low pass opens into the last light.
  const cliff = tex("coast_land_rocks_01_Diffuse", 1);
  const relief = tex("coast_land_rocks_01_nor_gl", 1);
  for (let i = 0; i < 5; i++) {
    const depth = 13 + i * 19;
    const g = new T.PlaneGeometry(5.8 * depth, 1, 800, 44);
    const v = g.attributes.position;
    for (let j = 0; j < v.count; j++) {
      const x = v.getX(j) / depth,
        t = v.getY(j) + 0.5;
      const turn = Math.max(0, Math.abs(x) - 1.12);
      const slope =
        Math.min(1.12, Math.abs(x - 0.08 - 0.094 * Math.sin(i * 4))) -
        0.42 * Math.min(1, turn);
      const n = (f: number) =>
        terrain.noise(x * f + 12 * i, 1.7 + t * f * 0.096, i + 0.32);
      const h =
        0.027 +
        i * 0.019 +
        slope * (0.46 - i * 0.05) +
        0.084 * n(6) +
        0.042 * n(16) +
        0.018 * n(48) +
        0.009 * n(119) +
        0.004 * n(190);
      g.attributes.uv.setXY(j, x * 7, h * t * 2.6);
      v.setXYZ(
        j,
        (x - Math.sign(x) * turn * 0.84) * depth,
        depth * (Math.max(0.012, h) * t - 0.012),
        -depth *
          (1 -
            turn * (1.42 - 0.61 * (1 - t)) -
            0.53 * (1 - t) +
            0.048 * n(12) +
            0.02 * n(40)),
      );
    }
    g.computeVertexNormals();
    mesh(
      scene,
      g,
      new T.MeshStandardMaterial({
        color: 0xbcb9d0,
        map: cliff,
        normalMap: relief,
        normalScale: new T.Vector2(0.58, 0.58),
        flatShading: false,
        roughness: 1,
      }),
    );
  }
  const floor = new T.PlaneGeometry(44, 44, 220, 220);
  floor.rotateX(-Math.PI / 2);
  const v = floor.attributes.position;
  function height(x: number, z: number) {
    const clearing =
      T.MathUtils.smoothstep(-x, 0, 1) *
      (1 - T.MathUtils.smoothstep(Math.abs(z), 5, 10));
    const dist = Math.max(0, Math.hypot(x, z) - 2);
    return (
      (1 - clearing) *
      (0.022 * terrain.noise(x * 4, z * 4, 1.1) +
        dist *
          (0.049 * terrain.noise(x * 0.5, z * 0.5, 1.8) + 0.012 * Math.abs(x)))
    );
  }
  for (let i = 0; i < v.count; i++) v.setY(i, height(v.getX(i), v.getZ(i)));
  floor.computeVertexNormals();
  mesh(
    scene,
    floor,
    new T.MeshStandardMaterial({
      map: tex("river_small_rocks_Diffuse", 19),
      normalMap: tex("river_small_rocks_nor_gl", 19),
      roughness: 1,
      color: 0x918783,
    }),
  );
  const rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 1),
    stone,
    2100,
  );
  const obj = new T.Object3D();
  function rock(x: number, y: number, z: number, r: number, h: number) {
    obj.position.set(x, y, z);
    obj.scale.set(r, h, r * (0.55 + rand() * 0.4));
    obj.rotation.set(rand() * 0.34, rand() * 6, rand() * 0.34 - 0.17);
    obj.updateMatrix();
    rocks.setMatrixAt(rocks.count, obj.matrix);
    rocks.setColorAt(
      rocks.count++,
      new T.Color().setScalar(0.24 + 0.63 * rand()),
    );
  }
  rocks.count = 0;
  for (let i = 0; i < 2000; i++) {
    const x = rand() * 19 - 9.5,
      z = rand() * 12 - 9;
    const radius =
      0.016 +
      0.08 * rand() ** 4 +
      Math.max(0, Math.abs(x) - 1.85) * 0.22 * rand() ** 5;
    const r = x < 0 && z > -5 ? Math.min(radius, 0.07) : radius;
    rock(x, height(x, z) - r * 0.09, z, r, r * (0.35 + rand() * 0.7));
  }
  rock(1.439, 0.108, -0.13, 0.424, 0.365);
  for (let i = 0; i < 15; i++) {
    const a = (i * 2 * Math.PI) / 15;
    rock(
      0.02 + 0.395 * Math.cos(a),
      0.043,
      0.32 + 0.395 * Math.sin(a),
      0.084 + 0.044 * rand(),
      0.067 + 0.063 * rand(),
    );
  }
  scene.add(rocks);
}

function hearth(scene: T.Scene) {
  const rand = rng(56),
    fire = new T.Group();
  scene.add(fire);
  fire.position.set(0.02, 0, 0.32);
  const light = new T.PointLight(0xff852e, 5, 6, 2);
  light.position.y = 0.49;
  fire.add(light);
  const bark = new T.MeshStandardMaterial({ color: 0x36211b, roughness: 1 });
  bark.onBeforeCompile = (s) => {
    s.fragmentShader =
      noise +
      "\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
      float charred=fb(vUv*vec2(38.,6.));
      diffuseColor.rgb*=.16+charred*charred*1.8;`,
      );
  };
  bark.defines = { USE_UV: "" };
  for (let j = 0; j < 9; j++) {
    const log = mesh(
      fire,
      new T.CylinderGeometry(0.046, 0.056, 0.59, 9),
      bark,
      rand() * 0.19 - 0.095,
      0.078 + j * 0.013,
      rand() * 0.2 - 0.1,
    );
    log.rotation.set(0, j * 2.1, 1.24 + rand() * 0.72, "YXZ");
  }
  const ember = new T.MeshBasicMaterial({ color: 0xff5821 });
  const coal = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.022),
    ember,
    130,
  );
  for (let i = 0; i < coal.count; i++) {
    const a = rand() * 6.28,
      r = rand() * 0.32;
    coal.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(
        r * Math.sin(a),
        0.046 + rand() * 0.08,
        r * Math.cos(a),
      ),
    );
    coal.setColorAt(i, new T.Color().setScalar(rand() ** 2));
  }
  fire.add(coal);
  const flame = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: time },
    vertexShader,
    fragmentShader:
      noise +
      `
      varying vec2 st;uniform float clock;
      void main(){
        float y=st.y,x=st.x-.5;
        vec2 p=vec2(8.*x,3.8*y-2.65*clock);
        float eddy=fb(p*.69+clock*.26);
        x+=(eddy-.46)*(.12+y*.6)-y*y*.1;
        float f=fb(p+eddy*3.4);
        float heat=1.-abs(x)*3.7-y*1.34+.86*(f-.47);
        float alpha=smoothstep(.02,.14,heat)*smoothstep(0.,.18,y);
        vec3 c=mix(vec3(1.,.12,.014),vec3(1.,.76,.22),smoothstep(.03,.5,heat));
        c+=vec3(.0,.29,.58)*smoothstep(.43,.68,heat);
        gl_FragColor=vec4(c,alpha);
      }`,
  });
  mesh(fire, new T.PlaneGeometry(1.04, 0.97), flame, 0, 0.53, 0.025);
  const halo = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader,
    fragmentShader: `varying vec2 st; void main(){float r=length(st-.5)*2.;gl_FragColor=vec4(1.,.36,.07,pow(max(0.,1.-r),3.)*.57);}`,
  });
  mesh(fire, new T.PlaneGeometry(2.55, 2.35), halo, 0, 0.39, 0.11);
  const sparks = new T.BufferGeometry(),
    v = new T.BufferAttribute(new Float32Array(100 * 3), 3);
  sparks.setAttribute("position", v);
  fire.add(
    new T.Points(
      sparks,
      new T.PointsMaterial({
        color: 0xffb24c,
        size: 0.009,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  return (t: number) => {
    light.intensity =
      5.4 +
      0.58 * Math.sin(12 * t) +
      0.38 * Math.sin(19 * t) +
      0.31 * Math.sin(37 * t);
    for (let i = 0; i < v.count; i++) {
      const u = (t * (0.37 + 0.17 * Math.sin(i)) + i * 0.618) % 1;
      v.setXYZ(
        i,
        0.16 * Math.sin(i * 52) + u * (0.22 + 0.26 * Math.sin(i * 18 + t * 2)),
        0.15 + u * u * (0.91 + 0.67 * Math.sin(i * 32)),
        0.15 * Math.cos(i),
      );
    }
    v.needsUpdate = true;
  };
}

export async function camp(canvas: HTMLCanvasElement) {
  await prepareModels();
  if (!canvas.isConnected) return;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.03, 220);
  scene.fog = new T.FogExp2(0xd5978b, 0.017);
  const sky = twilight(scene);
  sky.renderOrder = -10;
  const valley = new T.Group();
  scene.add(valley);
  landscape(valley);
  scene.add(new T.HemisphereLight(0x879ee6, 0x563c47, 0.52));
  const rim = new T.DirectionalLight(0xffc39a, 1.6);
  rim.position.set(-3, 2, -6);
  scene.add(rim);
  const burn = hearth(scene);
  const woman = actor();
  scene.add(woman.root);
  goldenHair(woman.root, false, true);
  const shade = contact();
  shade.color.setHex(0x170b09);
  for (const [x, z, w, d] of [
    [1.46, -0.13, 1.55, 1.12],
    [0.95, 0.02, 0.73, 0.48],
    [0.02, 0.32, 1.45, 1.31],
  ]) {
    mesh(scene, new T.PlaneGeometry(w, d), shade, x, 0.018, z).rotation.x =
      -Math.PI / 2;
  }
  const hair = flowingHair(woman.root, false);
  woman.root.position.set(1.31, -0.45, -0.1);
  woman.root.rotation.y = -1.33;
  woman.shadow.visible = false;
  const readout = document.createElement("div");
  readout.className = "flightTime";
  canvas.parentElement!.append(readout);
  const film = prologue(scene, camera, sky, woman, hair, valley, readout);
  let elapsed = -1,
    last = 0,
    finish: (() => void) | undefined;
  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    (sky.material as T.ShaderMaterial).uniforms.aspect.value = camera.aspect;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);
  const start = performance.now();
  const previous = time.value;
  function draw(t: number) {
    time.value = t;
    if (elapsed >= 0) {
      film(Math.min(22, elapsed), t);
    } else {
      const narrow = camera.aspect < 1;
      camera.position.set(
        0.14 * Math.sin(0.11 * t) + (narrow ? 0.66 : 0),
        1.15,
        narrow ? Math.max(5.2, 3.92 / camera.aspect) : 4.16,
      );
      camera.lookAt(
        narrow ? 0.66 : 0,
        narrow ? Math.max(1.44, 0.81 / camera.aspect) : 0.925,
        0,
      );
      woman.pose(t, 0, 0, 0, 0, 0, 1, true);
      hair(t, 0);
    }

    burn(t);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop((now) => {
    if (elapsed >= 0)
      elapsed += Math.min(0.15, Math.max(0, (now - last) / 1000));
    last = now;
    draw((now - start) * 0.001);
    if (elapsed >= 22) finish?.();
  });
  return {
    frameAt(seconds: number) {
      renderer.setAnimationLoop(null);
      elapsed = seconds - 3;
      draw(seconds);
      return canvas.toDataURL("image/jpeg", 0.97);
    },
    play(done: () => void) {
      elapsed = 0;
      finish = done;
    },
    stop() {
      time.value = previous;
      window.removeEventListener("resize", resize);
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
