import { yachtScale as scale, deckY, helmZ } from "./yachtDimensions";

import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { T, V, mesh, group, box, ball, tube, lit, glow } from "./kit";
import { attach } from "./habitat";
import { flotation } from "./flotation";
import { advanceHull } from "./shallows";

export function launch(scene: T.Scene) {
  const root = group(scene);
  root.scale.setScalar(scale);
  const white = lit(0xeaf1f5, 0.36, 0.22),
    dark = lit(0x142337, 0.46, 0.28),
    silver = lit(0xb3c9d1, 0.83, 0.17),
    teak = lit(0xba8052, 0, 0.61),
    glass = new T.MeshPhysicalMaterial({
      color: 0x103445,
      roughness: 0.105,
      metalness: 0.54,
      clearcoat: 1,
    }),
    led = glow(0xb9faff),
    warm = glow(0xffc477);
  const leather = lit(0xd9d2bf, 0.04, 0.57);
  teak.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 localDeck;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n localDeck=position;",
      );
    shader.fragmentShader =
      "varying vec3 localDeck;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    float board=localDeck.x/.123;
    float id=floor(board);
    float grain=sin(89.*board+2.7*sin(localDeck.z*2.1+board*5.)+id*71.);
    float aa=max(.001,fwidth(board));
    float seam=smoothstep(.027-aa,.027+aa,abs(fract(board)-.5));
    diffuseColor.rgb*=.91+.122*sin(id*46.)+.082*grain*(1.-smoothstep(.018,.12,aa));
    diffuseColor.rgb*=mix(.18,1.,seam);
    `,
      );
  };
  // Stations along the keel. The chines run continuously into the stem.
  function shell(rows: number[][], mat: T.Material) {
    const g = new T.BufferGeometry(),
      verts = [],
      idx = [];
    for (const [i, [z, w, y, h]] of rows.entries()) {
      for (let k = 0; k <= 32; k++) {
        const a = (k * Math.PI) / 16,
          c = Math.cos(a),
          s = Math.sin(a);
        const n = verts.length / 3;
        verts.push(
          w * Math.sign(c) * Math.abs(c) ** 0.51 * (0.94 + 0.06 * s),
          y + h * Math.sign(s) * Math.abs(s) ** 0.55,
          z,
        );
        if (i && k) idx.push(n - 34, n - 33, n, n - 34, n, n - 1);
      }
    }
    g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    mat.side = T.DoubleSide;
    mesh(root, g, mat);
  }
  const lines = loftHull(root, white, dark, silver);
  shell(
    lines.map(([z, w, y]) => [z, w * 0.94, y + 0.07, 0.062]),
    teak,
  );
  // Low foredeck and a frameless, swept wraparound deflector.
  shell(
    [
      [-6.61, 0.01, 1.34, 0.01],
      [-4.2, 1.52, 1.16, 0.16],
      [-1.4, 1.88, 1.085, 0.27],
      [-0.58, 1.71, 1.05, 0.25],
      [-0.52, 0.01, 1.05, 0.018],
    ],
    white,
  );
  // Flush skylight, sun pad and recessed foredeck fittings.
  const hatch = lit(0x102433, 0.48, 0.13);
  for (const [w, h, d, y, mat] of [
    [1.69, 0.074, 1.48, 1.337, silver],
    [1.59, 0.067, 1.38, 1.365, hatch],
  ] as const)
    mesh(root, new RoundedBoxGeometry(w, h, d, 4, 0.036), mat, 0, y, -3.36);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = side * (0.205 + 0.415 * j);
      mesh(
        root,
        new RoundedBoxGeometry(0.406, 0.132, 1.42, 5, 0.064),
        leather,
        x,
        1.37 - 0.023 * j,
        -1.79,
      );
    }
    tube(
      root,
      silver,
      [
        new V(side * 0.91, 1.316, -4.27),
        new V(side * 1.33, 1.309, -3.09),
        new V(side * 1.46, 1.266, -1.02),
      ],
      0.019,
    );
    for (let j = 0; j < 5; j++)
      box(
        root,
        dark,
        side * 1.06,
        1.323,
        -3.37 + 0.109 * j,
        0.194,
        0.016,
        0.043,
      );
    for (const [z, w, y] of [lines[2], lines[4], lines[6]]) {
      box(root, silver, side * w * 0.807, y + 0.15, z, 0.089, 0.085, 0.18);
      box(root, silver, side * w * 0.807, y + 0.204, z, 0.064, 0.04, 0.392);
    }
  }
  ball(root, silver, 0, 1.35, -5.19, 0.275, 0.038, 0.275);
  ball(root, hatch, 0, 1.38, -5.19, 0.232, 0.024, 0.232);
  const screen = new T.PlaneGeometry(1, 1, 48, 7);
  const sp = screen.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i) * 2,
      h = sp.getY(i) + 0.5;
    sp.setXYZ(
      i,
      1.81 * u * (1 - 0.067 * h),
      0.97 + 0.79 * h * (1 - 0.62 * u ** 4),
      -0.9 + u * u * 1.99 + 0.54 * h,
    );
  }
  screen.computeVertexNormals();
  tube(
    root,
    silver,
    Array.from({ length: 49 }, (_, i) => new V().fromBufferAttribute(sp, i)),
    0.024,
  );
  mesh(
    root,
    screen,
    new T.MeshPhysicalMaterial({
      color: 0x427787,
      metalness: 0.23,
      roughness: 0.084,
      transparent: true,
      opacity: 0.57,
      side: T.DoubleSide,
      depthWrite: false,
      clearcoat: 1,
    }),
  );
  for (const s of [-1, 1]) {
    const coaming = new RoundedBoxGeometry(0.39, 0.57, 4.8, 4, 0.18);
    mesh(root, coaming, white, s * 1.93, 1.13, 1.31);
    mesh(
      root,
      new RoundedBoxGeometry(0.24, 0.21, 4.61, 3, 0.09),
      leather,
      s * 1.88,
      1.38,
      1.26,
    );
    box(root, led, s * 1.72, 1.11, 1.39, 0.028, 0.026, 3.47);
  }
  const rail = (m: T.Material, r: number, ...points: number[][]) =>
    tube(
      root,
      m,
      points.map((v) => new V(...v)),
      r,
    );
  for (const s of [-1, 1]) {
    for (const [m, y, w, r] of [
      [silver, -0.023, 1.006, 0.028],
      [led, -0.052, 1.004, 0.009],
      [white, 0.098, 0.954, 0.062],
      [silver, 0.43, 0.9, 0.023],
    ] as const) {
      rail(
        m,
        r,
        ...lines
          .slice(0, -1)
          .map(([z, b, h]) => [
            b * s * w,
            h +
              (y < 0
                ? T.MathUtils.lerp(
                    0.069,
                    y,
                    T.MathUtils.smoothstep(z, -7.75, -5.34),
                  )
                : y),
            z,
          ]),
      );
    }
    for (const [z, w, y] of lines.slice(1, -1))
      rail(
        silver,
        0.014,
        [s * w * 0.9, y + 0.12, z],
        [s * w * 0.9, y + 0.43, z],
      );
    for (let j = 0; j < 2; j++) {
      const z = 3.46 + j * 0.89;
      ball(root, white, s * 1.51, 1.19, z, 0.44, 0.22, 0.57);
      ball(root, dark, s * 1.81, 1.39, z, 0.145, 0.32, 0.59);
    }
    ball(root, glow(s < 0 ? 0xff3f26 : 0x45ffd9), s * 2.11, 1.21, 0.91, 0.052);
    ball(root, dark, s * 1.36, 0.14, 6.01, 0.38, 0.23, 0.3);
    ball(root, led, s * 1.36, 0.17, 6.25, 0.26, 0.08, 0.048);
  }
  box(root, teak, 0, 0.55, 6.18, 3.68, 0.145, 0.98);
  box(root, warm, 0, 0.525, 6.68, 3.61, 0.025, 0.018);
  for (let i = -14; i <= 14; i++)
    box(root, dark, i * 0.123, 0.625, 6.18, 0.008, 0.006, 0.97);
  for (let j = 0; j < 7; j++) {
    const x = (j - 3) * 0.384;
    mesh(
      root,
      new RoundedBoxGeometry(0.377, 0.24, 1.12, 2, 0.048),
      leather,
      x,
      1.06,
      5.1,
    );
    mesh(
      root,
      new RoundedBoxGeometry(0.377, 0.32, 0.19, 2, 0.041),
      dark,
      x,
      1.29,
      4.61,
    ).rotation.x = -0.15;
  }
  mesh(
    root,
    new RoundedBoxGeometry(2.98, 0.31, 0.18, 3, 0.066),
    dark,
    0,
    0.81,
    5.89,
  );
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.font = "500 73px Helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff3cd";
    Array.from("VESPER").forEach((ch, i) => ctx.fillText(ch, 84 + i * 120, 75));
    const map = new T.CanvasTexture(canvas);
    mesh(
      root,
      new T.PlaneGeometry(1.69, 0.212),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      0,
      0.818,
      5.985,
    );
  }
  for (const s of [-1, 1]) {
    box(root, warm, s * 1.14, 0.832, 5.986, 0.45, 0.029, 0.021);
    rail(
      silver,
      0.022,
      [s * 1.53, 0.65, 6.37],
      [s * 1.53, 0.74, 6.37],
      [s * 1.53, 0.74, 6.11],
      [s * 1.53, 0.65, 6.11],
    );
  }
  const consoleBase = group(
    root,
    0,
    1.04 * (1 - 1 / scale),
    1.43 * (1 - 1 / scale),
  );
  consoleBase.scale.setScalar(1 / scale);
  // Raised command console, twin chrome grips, and a recessed instrument strip.
  mesh(
    consoleBase,
    new RoundedBoxGeometry(1.24, 0.82, 0.54, 4, 0.1),
    white,
    0,
    1.44,
    0.71,
  );
  mesh(
    consoleBase,
    new RoundedBoxGeometry(1.29, 0.23, 0.62, 4, 0.08),
    dark,
    0,
    1.89,
    0.71,
  );
  box(consoleBase, glass, 0, 2, 0.84, 1.07, 0.052, 0.29).rotation.x = -0.32;
  for (let i = -8; i <= 8; i++)
    box(
      consoleBase,
      led,
      i * 0.054,
      2.016,
      0.92,
      0.039,
      0.018,
      0.025 + Math.abs(i) * 0.006,
    );
  for (const s of [-1, 1]) {
    tube(
      consoleBase,
      silver,
      [
        new V(s * 0.12, 1.91, 0.89),
        new V(s * 0.25, 2.04, 1.02),
        new V(s * 0.25, 2.19, 1.02),
      ],
      0.033,
    );
    ball(consoleBase, dark, s * 0.25, 2.12, 1.02, 0.039, 0.101, 0.039);
  }
  const pos = new V(),
    velocity = new V(),
    helm = group(root, 0, deckY / scale, helmZ / scale);
  const buoyancy = flotation(lines.map((row) => row.map((x) => x * scale)));
  let yaw = 0,
    rudder = 0,
    speed = 0,
    impact = 0;
  function reset(harbour = false) {
    if (harbour) pos.set(173, 0, -1190);
    else pos.set(42, 0, 0);
    velocity.set(0, 0, 0);
    yaw = harbour ? 0.07 : -0.32;
    speed = impact = rudder = 0;
    buoyancy.reset();
  }
  reset();
  return {
    root,
    pos,
    helm,
    reset,
    moor(x: number, z: number, heading: number) {
      reset();
      pos.set(x, 0, z);
      yaw = heading;
    },
    attitude: new T.Euler(0, 0, 0, "YXZ"),
    lift: 0,
    get speed() {
      return speed;
    },
    get slam() {
      return impact;
    },
    get yaw() {
      return yaw;
    },
    step(dt: number, t: number, gas: number, steer: number, brake: boolean) {
      const damp = T.MathUtils.damp;
      rudder = damp(rudder, steer, 4.1, dt);
      // Neutral throttle holds the selected speed. Pass through a stopped
      // frame before engaging the opposite direction, even at low FPS.
      const opposing = gas * speed < 0;
      if (brake) {
        speed = damp(speed, 0, 4.5, dt);
        if (Math.abs(speed) < 0.08) speed = 0;
      } else if (opposing) {
        speed =
          Math.sign(speed) *
          Math.max(
            0,
            Math.abs(speed) -
              dt * Math.abs(gas) * (10 + 0.063 * Math.abs(speed)),
          );
      } else if (gas) {
        const drag = Math.abs(speed) * (0.027 + 0.00074 * Math.abs(speed));
        speed += dt * gas * ((gas > 0 ? 8.7 : 3.2) - drag);
      }
      speed = T.MathUtils.clamp(speed, -8, 300 / 3.6);
      // Docking thrusters allow a pivot when the hull is stopped against
      // a bank. Hand steering back to the rudder as water speed builds.
      const flow = Math.tanh(speed * 0.31);
      const turn =
        -rudder *
        ((flow * 0.82) / (1 + 0.019 * Math.abs(speed)) +
          (speed < 0 ? -1 : 1) * 0.49 * (1 - Math.abs(flow)));
      yaw += turn * dt;
      velocity.lerp(
        new V(-Math.sin(yaw) * speed, 0, -Math.cos(yaw) * speed),
        1 - Math.exp(-dt * 3.32),
      );
      if (!speed) velocity.setScalar(0);
      else velocity.setLength(Math.abs(speed));
      const retention = advanceHull(pos, velocity, dt);
      speed *= retention;
      if (Math.abs(speed) < 0.08 && retention < 1) speed = 0;
      if (!speed) velocity.setScalar(0);
      const {
        height,
        pitch,
        roll,
        impact: slam,
      } = buoyancy.update(dt, t, pos, yaw, velocity, speed, turn);
      impact = slam;
      root.position.copy(pos);
      this.lift = height;
      this.attitude.set(pitch, yaw, roll, "YXZ");
      root.position.y += height;
      root.rotation.set(pitch, yaw, roll, "YXZ");
      attach(root);
    },
  };
}

export function loftHull(
  root: T.Group,
  white: T.Material,
  dark: T.Material,
  silver: T.Material,
) {
  const lines = [
    [-7.75, 0, 1.31],
    [-7.1, 0.56, 1.22],
    [-5.5, 1.47, 1.07],
    [-3.5, 2.02, 0.92],
    [-1, 2.28, 0.87],
    [2.8, 2.22, 0.83],
    [5.84, 1.99, 0.75],
    [6.18, 1.77, 0.71],
    [6.2, 0, 0.69],
  ];
  // Loft the hull from the sheer to a deep V. The lower stations sweep
  // aft and rise to meet the deck, leaving no vertical wall at the stem.
  const sheer = new T.CatmullRomCurve3(
    lines.map(([z, w, h]) => new V(w, h, z)),
  );
  const sections = sheer.getPoints(96);
  const chine = (v: T.Vector3, depth: number, side: number) => {
    const entry = 1 - T.MathUtils.smoothstep(v.z, -7.75, -2.35);
    const tip = T.MathUtils.smoothstep(v.z, -7.75, -5.34);
    const flare =
      1 - 0.035 * depth - 0.082 * depth ** 2 - 0.883 * Math.pow(depth, 5);
    const width = v.x * flare * (1 - 0.4 * entry * depth);
    return new V(
      side * width,
      v.y + 0.11 - depth * (0.08 + 1.6 * tip),
      v.z + entry * tip * depth * 1.74,
    );
  };
  function band(
    side: number,
    mat: T.Material,
    low: (u: number) => number,
    high: (u: number) => number,
    offset = 0,
  ) {
    const g = new T.PlaneGeometry(1, 1, 96, 8),
      p = g.attributes.position;
    for (let j = 0; j <= 8; j++)
      for (const [i, v] of sections.entries()) {
        const q = chine(v, T.MathUtils.lerp(low(v.z), high(v.z), j / 8), side);
        p.setXYZ(j * 97 + i, q.x + side * offset, q.y, q.z);
      }
    g.computeVertexNormals();
    mat.side = T.DoubleSide;
    mesh(root, g, mat);
  }
  const inset = lit(0x0b2234, 0.55, 0.15);
  for (const side of [-1, 1]) {
    band(
      side,
      white,
      () => 0,
      () => 0.71,
    );
    band(
      side,
      dark,
      () => 0.71,
      () => 1,
    );
    const top = (z: number) => 0.155 + 0.042 * Math.sin(z * 0.69);
    const width = (z: number) =>
      0.158 *
      T.MathUtils.smoothstep(z, -6.38, -2.5) *
      (1 - T.MathUtils.smoothstep(z, 3.39, 4.93));
    band(side, inset, top, (z) => top(z) + width(z), 0.012);
    band(
      side,
      silver,
      () => 0.635,
      () => 0.654,
      0.009,
    );
    for (const level of [0.74, 0.86]) {
      tube(
        root,
        silver,
        sections.slice(16, 84).map((v) => chine(v, level, side)),
        0.017,
      );
    }
  }
  return lines;
}
