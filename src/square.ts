import { monument as socrates } from "./socrates";
import { seat, turned, bent } from "./terrace";
import { climate, moistureShader } from "./climate";
import { facadeRelief, facadeShader } from "./facadeLight";
import { joinery } from "./joinery";
import {
  T,
  V,
  group,
  lit,
  glow,
  mesh,
  cyl,
  tube,
  time,
  rng,
  noise,
} from "./kit";
import { attach, curve } from "./habitat";
import { flare } from "./finish";
import { bakes, suitesGLSL } from "./workshop";
import { waveShader } from "./river";

import {
  plaza,
  fronts,
  hallSites,
  halfX,
  halfZ,
  cafeX,
  lampX,
  fountainX,
} from "./court";
export { plaza, squareBlocked } from "./court";
const { sin, cos, PI, abs, hypot } = Math;
const tau = PI * 2;
// North is the City Hall front. Keep a street open at every corner and
// connect the pedestrian precinct to the outer boulevards.
// The old town occupies nine modern blocks. Split the perimeter into
// walkable streets rather than scaling the shop doors with the plaza.
export const oldTown = (x: number, z: number) =>
  abs(x - plaza.x) < 240 && abs(z - plaza.z) < 240;
export function solstice(
  scene: T.Scene,
  mirror: T.Texture,
  projection: T.Matrix4,
  waves: T.Texture,
) {
  const p = group(scene, plaza.x, 0, plaza.z);
  attach(p);
  const detail = group(p),
    random = rng(76001),
    loader = new T.TextureLoader();
  const fittings = joinery(detail);
  const textures: T.Texture[] = [];
  function scan(name: string, scale: number, color = 0xffffff) {
    function texture(kind: string) {
      const t = loader.load("/solstice/" + name + "_" + kind + ".jpg");
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 8;
      if (kind === "Diffuse") t.colorSpace = T.SRGBColorSpace;
      textures.push(t);
      return t;
    }
    const m = new T.MeshStandardMaterial({
      map: texture("Diffuse"),
      normalMap: texture("nor_gl"),
      roughnessMap: texture("Rough"),
      roughness: 0.94,
      color,
    });
    if (name === "clay_roof_tiles_02") m.color.setRGB(2.05, 1.08, 0.72);
    if (name === "grey_plaster" && color === 0xffffff)
      m.color.multiplyScalar(2.1);
    m.customProgramCacheKey = () => name;
    m.onBeforeCompile = (s) => {
      // Tile scans in metres across all instance sizes, including end walls.
      s.vertexShader = s.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
     #ifdef USE_INSTANCING
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 repeatUV=vec2(abs(normal.x)>.6?size.z:size.x,abs(normal.y)>.6?size.z:size.y);
      vMapUv=uv*repeatUV/${scale.toFixed(2)};
      vNormalMapUv=vRoughnessMapUv=vMapUv;
     #endif`,
      );
    };
    return m;
  }
  const ashlar = scan("medieval_blocks_02", 3.5, 0xb4a592),
    stucco = scan("grey_plaster", 3.2),
    clay = scan("clay_roof_tiles_02", 3.8),
    slate = scan("grey_roof_tiles", 3.8, 0x485467);
  const limestone = lit(0xdabf97, 0.04, 0.74),
    ivory = lit(0xffedcc, 0.05, 0.61),
    shadow = lit(0x20191b, 0.02, 0.82),
    copper = lit(0x476361, 0.63, 0.37),
    brass = lit(0xe5a24d, 0.69, 0.26),
    iron = lit(0x222231, 0.42, 0.49),
    light = glow(0xffd68a),
    litGold = glow(0xffb759);
  const dayGlass = new T.Color(0xb3bcba);
  const lampGlows: T.Object3D[] = [];
  const windowMat = lit(0x29313b, 0.43, 0.23);
  windowMat.onBeforeCompile = (s) => {
    s.uniforms.suites = { value: bakes.suites ?? null };
    s.uniforms.courtDay = climate.daylight;
    s.uniforms.furnished = { value: !!bakes.suites };
    s.vertexShader =
      "varying vec2 pane;flat out float seed;flat out vec2 sash;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   // Only the rectangular upper bays have a central crossbar.
   sash=abs(length(instanceMatrix[2].xyz)-.044)<.0001?
      vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)):vec2(0.);
   pane=uv;seed=fract(dot(instanceMatrix[3].xz,vec2(.163,.234))+instanceMatrix[3].y*.373);`,
      );
    s.fragmentShader =
      "varying vec2 pane;flat in float seed;flat in vec2 sash;\n" +
      "uniform float courtDay;\n" +
      suitesGLSL +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
   vec3 inside=furnished?interiorView(clamp(pane,.001,.999),normalize(vViewPosition).xy*.21,seed,seed>.8):vec3(.45);
   // Integrate the narrow bars over a pixel footprint. Hard geometry
   // alone aliases when a mullion is smaller than a pixel across.
   vec2 pixel=max(fwidth(pane),vec2(.00001));
   vec2 inset=min(pane,1.-pane);
   vec2 glass=smoothstep(vec2(0.),pixel*1.4,inset);
   float coverage=glass.x*glass.y;
   if(sash.x>0.){
     vec2 halfBar=vec2(.0305,.027)/sash;
     vec2 d=abs(pane-vec2(.5,.66));
     vec2 bar=clamp((halfBar-d)/pixel+.5,0.,1.)-clamp((-halfBar-d)/pixel+.5,0.,1.);
     coverage*=(1.-bar.x)*(1.-bar.y);
   }
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.25,.31)*(.45+seed*.7),courtDay);
   diffuseColor.rgb=mix(vec3(.016,.016,.022),diffuseColor.rgb,coverage);
   totalEmissiveRadiance+=coverage*mix(vec3(1.,.51,.21),vec3(.12,.16,.2),courtDay)*(.09+1.3*inside)*smoothstep(.32,.75,seed);`,
      );
  };
  // Each material/shape pair is one instanced draw. Fine joinery drops
  // out before the far skyline, leaving towers and roof silhouettes.
  const cube = new T.BoxGeometry(),
    post = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    cone = new T.ConeGeometry(0.5, 1, 8),
    pyramid = new T.ConeGeometry(0.7071, 1, 4).rotateY(PI / 4),
    sphere = new T.SphereGeometry(0.5, 12, 8),
    arch = new T.TorusGeometry(0.5, 0.047, 6, 22, PI),
    halo = new T.TorusGeometry(0.5, 0.016, 6, 48),
    disk = new T.CircleGeometry(0.5, 48),
    semi = new T.CircleGeometry(0.5, 24, 0, PI);
  type Part = {
    mat: T.Material;
    geo: T.BufferGeometry;
    small: boolean;
    matrices: T.Matrix4[];
    colors: number[];
  };
  // Single gilded fascia atlas for the cafés facing the square.
  const names = [
    "LE RENARD",
    "LE CORNET",
    "LA LOUVE",
    "LE SAC",
    "LA BROUETTE",
    "LE ROY D’ESPAGNE",
    "L’ÉTOILE",
    "LE CYGNE",
    "L’ARBRE D’OR",
    "LA ROSE",
    "LE MONT THABOR",
    "LE ROI DE BAVIÈRE",
  ];
  const fascia = document.createElement("canvas");
  fascia.width = 1024;
  fascia.height = 128 * names.length;
  const ctx = fascia.getContext("2d")!;
  ctx.textAlign = "center";
  names.forEach((name, i) => {
    const y = i * 128;
    ctx.fillStyle = ["#182a2a", "#30201a", "#19242c"][i % 3];
    ctx.fillRect(0, y, 1024, 128);
    ctx.strokeStyle = "#b79962";
    ctx.lineWidth = 3;
    ctx.strokeRect(8, y + 8, 1008, 112);
    ctx.fillStyle = "#ffe4a4";
    ctx.font = "58px Georgia";
    ctx.fillText(name, 512, y + 84, 852);
    for (const x of [62, 962]) {
      ctx.beginPath();
      ctx.arc(x, y + 64, 6, 0, tau);
      ctx.fill();
    }
  });
  const signs = new T.CanvasTexture(fascia);
  signs.colorSpace = T.SRGBColorSpace;
  signs.anisotropy = 8;
  textures.push(signs);
  const lettering = new T.MeshBasicMaterial({ map: signs });
  const signGeo = new T.PlaneGeometry();
  lettering.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      vMapUv.y=1.-(instanceColor.r+1.-uv.y)/12.;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      "",
    );
  };
  const batches = new Map<string, Part>();
  let frame = new T.Matrix4(),
    monument = 1;
  const pen = new T.Object3D();
  function facade(x: number, z: number, a = 0) {
    frame
      .makeRotationY(a)
      .scale(new V(monument, monument, monument))
      .setPosition(x, 0, z);
  }
  let trim = 0xffffff;
  function part(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: T.BufferGeometry = cube,
    rz = 0,
    rx = 0,
    shade = mat === limestone || mat === ivory ? trim : 0xffffff,
  ) {
    const small = Math.max(w, h, d) < 3.4 || Math.min(w, h, d) < 0.095;
    const key = mat.uuid + geo.uuid + small;
    let b = batches.get(key);
    if (!b) {
      b = { mat, geo, small, matrices: [], colors: [] };
      batches.set(key, b);
    }
    pen.position.set(x, y, z);
    pen.rotation.set(rx, 0, rz);
    pen.scale.set(w, h, d);
    pen.updateMatrix();
    b.matrices.push(pen.matrix.clone().premultiply(frame));
    b.colors.push(shade);
  }
  const palette = [
    0xfff7e6, 0xf7ce89, 0xea9880, 0xaccbc3, 0xeab79f, 0xfff9ed, 0x93b1ca,
    0xffedc4,
  ];
  function finial(x: number, y: number, z: number, h: number) {
    part(brass, x, y + h * 0.5, z, 0.062, h, 0.062, post);
    part(brass, x, y + h * 0.65, z, 0.37, 0.42, 0.37, sphere);
    part(litGold, x, y + h, z, 0.12, 0.19, 0.12, sphere);
  }
  function gable(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
  ) {
    part(m, x, y + h * 0.5, z, w, h, d, pyramid);
    for (const s of [-1, 1])
      part(
        ivory,
        x + s * w * 0.25,
        y + h * 0.5,
        z + d * 0.5,
        0.2,
        hypot(w * 0.5, h),
        0.23,
        cube,
        s * Math.atan2(w * 0.5, h),
      );
  }
  function bay(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    style: number,
  ) {
    part(limestone, x, y, z, w + 0.42, h + 0.39, 0.24);
    part(shadow, x, y, z + 0.13, w + 0.14, h + 0.15, 0.12);
    part(windowMat, x, y, z + 0.2, w, h, 0.044);

    for (const s of [-1, 1])
      part(ivory, x + s * (w * 0.5 + 0.14), y, z + 0.18, 0.13, h + 0.32, 0.18);
    part(ivory, x, y - h * 0.5 - 0.13, z + 0.18, w + 0.6, 0.16, 0.58);
    part(ivory, x, y + h * 0.5 + 0.17, z + 0.14, w + 0.62, 0.18, 0.51);
    if (style === 1)
      gable(x, y + h * 0.5 + 0.24, z + 0.2, w + 0.62, 0.55, 0.22, limestone);
    if (style === 2)
      part(
        limestone,
        x,
        y + h * 0.5 + 0.24,
        z + 0.1,
        w + 0.38,
        0.91,
        0.36,
        arch,
      );
    if (style === 3) {
      part(limestone, x, y - h * 0.5 - 0.19, z + 0.48, w + 1, 0.23, 1.18);
      part(iron, x, y - h * 0.5 + 0.68, z + 1, w + 0.94, 0.06, 0.06);
      for (let j = -5; j <= 5; j++)
        part(
          iron,
          x + (j * (w + 0.9)) / 10,
          y - h * 0.5 + 0.27,
          z + 1,
          0.038,
          0.82,
          0.04,
        );
    }
  }
  for (const [row, front] of fronts.entries()) {
    const { x: u, z: v, angle: a, width, heights, first } = front,
      depth = 13,
      n = heights.length;
    facade(u, v, a);
    const w = width / n;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w - width / 2,
        stories = Math.max(
          2,
          Math.round(
            (heights[i] - (first === 14 && i >= 5 && i <= 11 ? 7 : 11)) / 3.79,
          ),
        ),
        top = 5.5 + stories * 3.79,
        tint = palette[Math.floor(random() * palette.length)],
        span = depth * 0.5 + 0.48,
        rise = Math.min(4, heights[i] - top - 0.1),
        style = Math.floor(random() * 4);
      trim = new T.Color(tint).lerp(new T.Color(0xffffff), 0.52).getHex();
      part(
        stucco,
        x,
        top * 0.5,
        -depth * 0.5,
        w - 0.025,
        top,
        depth,
        cube,
        0,
        0,
        tint,
      );
      part(ashlar, x, 2.65, 0.04, w, 5.3, 0.31);
      for (const [y, h, d] of [
        [0.35, 0.7, 0.59],
        [5.26, 0.42, 0.69],
        [5.56, 0.16, 0.94],
        [top - 0.59, 0.21, 0.48],
        [top - 0.27, 0.37, 0.8],
        [top, 0.16, 1.13],
      ])
        part(y < 1 ? ashlar : ivory, x, y, 0.1, w, h, d);
      for (const s of [-1, 1]) {
        part(
          (i + row * 3) % 7 === 2 ? slate : clay,
          x,
          top + rise * 0.5,
          -depth * 0.5 + s * span * 0.5,
          w + 0.07,
          0.24,
          hypot(span, rise),
          cube,
          0,
          s * Math.atan2(rise, span),
        );
        for (let j = 0; j < stories; j++)
          part(
            ivory,
            x + s * (w * 0.5 - 0.37),
            7.42 + j * 3.79,
            0.12,
            0.51,
            3.7,
            0.27,
          );
        part(
          ashlar,
          x + s * w * 0.32,
          top + rise - 0.31,
          -depth * 0.5 - 0.89,
          0.82,
          3.5,
          0.75,
        );
        part(
          limestone,
          x + s * w * 0.32,
          top + rise + 1.44,
          -depth * 0.5 - 0.89,
          1,
          0.24,
          0.92,
        );
      }
      if (row !== 2 || i < 5 || i > 11) {
        const sign = (i + row * 5) % names.length;
        part(iron, x, 3.43, 0.81, w - 0.48, 0.68, 0.18);
        part(lettering, x, 3.43, 0.91, w - 0.55, 0.62, 1, signGeo, 0, 0, sign);
      }
      const shops = w < 7 ? 2 : 3;
      // Use the same joinery kit on both streets. Turn the local frame
      // around the house centre so the outer doors open to the boulevard.
      const frontFrame = frame.clone();
      for (const rear of [false, true]) {
        if (rear) {
          frame
            .multiply(new T.Matrix4().makeTranslation(2 * x, 0, -depth))
            .multiply(new T.Matrix4().makeRotationY(PI));
          part(ashlar, x, 2.64, 0.03, w, 5.28, 0.32);
          for (const [y, h, d] of [
            [0.27, 0.54, 0.58],
            [5.22, 0.35, 0.73],
            [5.52, 0.16, 1.05],
            [top - 0.49, 0.19, 0.57],
            [top - 0.21, 0.29, 0.92],
          ])
            part(y < 1 ? ashlar : ivory, x, y, 0.11, w, h, d);
          part(copper, x, top - 0.055, 0.55, w, 0.15, 0.21);
          const pipe = x - w / 2 + 0.24;
          part(iron, pipe, top / 2, 0.49, 0.14, top, 0.14, post);
          for (let y = 0.45; y < top; y += 3.79)
            part(brass, pipe, y, 0.49, 0.19, 0.115, 0.19, post);
          for (let side of [-1, 1]) {
            for (let k = 0; k * 0.57 < top - 5.95; k++)
              part(
                limestone,
                x + side * (w / 2 - 0.231),
                5.92 + k * 0.57,
                0.045,
                k % 2 ? 0.34 : 0.46,
                0.535,
                0.24,
              );
          }
          for (let f = 0; f < stories; f++) {
            if (f) part(limestone, x, 5.5 + 3.79 * f, 0.09, w, 0.135, 0.28);
            for (let j = 0; j < shops; j++) {
              const bx = x + w * ((j + 0.5) / shops - 0.5);
              const balcony =
                f === 0 && (style === 3 || (j === 1 && i % 2 === 1));
              bay(
                bx,
                7.42 + 3.79 * f,
                0,
                1.32,
                f === 0 ? 2.29 : 2.03,
                balcony ? 3 : f === 0 ? 1 : 0,
              );
              if (f > 0 && style === 2)
                for (const side of [-1, 1])
                  part(
                    copper,
                    bx + side * 1.03,
                    7.42 + 3.79 * f,
                    0.086,
                    0.35,
                    2.07,
                    0.12,
                  );
            }
          }
          const lampX = x - w / 2 + w / shops;
          part(iron, lampX, 3.55, 0.56, 0.09, 0.09, 0.78);
          part(light, lampX, 3.21, 0.88, 0.265, 0.45, 0.265, post);
          part(iron, lampX, 3.52, 0.88, 0.51, 0.25, 0.51, cone);
          part(iron, lampX, 2.96, 0.88, 0.36, 0.07, 0.36, post);
        }
        for (let j = 0; j < shops; j++) {
          const ax = x + w * ((j + 0.5) / shops - 0.5),
            aw = w / shops - 0.55;
          if (j === 0)
            fittings.add(
              i % 2 ? "door_centered_large_01" : "door_centered_small_01",
              frame,
              ax,
              0.02,
              0.41,
              Math.min(1.1, aw / (i % 2 ? 2.1 : 1.5)),
              1.07,
            );
          else
            fittings.add(
              i % 3 ? "window_centered_double_02" : "window_centered_large_02",
              frame,
              ax,
              0.12,
              0.41,
              (aw - 0.2) / (i % 3 ? 2.62 : 2.12),
              1.23,
            );
          if (j > 0) {
            // Recessed bronze shop windows with lit interiors and transoms.
            part(windowMat, ax, 1.67, 0.688, aw - 0.29, 2.07, 0.065);
            for (const k of [-1, 0, 1]) {
              const px = ax + k * (aw - 0.28) * 0.5;
              part(iron, px, 1.67, 0.746, 0.056, 2.15, 0.088);
            }
            for (const y of [0.61, 2.21, 2.72])
              part(iron, ax, y, 0.742, aw - 0.23, 0.075, 0.101);
            part(brass, ax, 0.57, 0.734, aw - 0.18, 0.072, 0.24);
          }
          part(windowMat, ax, 1.53, 0.25, aw, 3.06, 0.15);
          // Radial bronze glazing bars follow the elliptical fanlight.
          part(windowMat, ax, 3.06, 0.32, aw, 3.58, 1, semi);
          part(iron, ax, 3.07, 0.41, aw, 0.12, 0.17);
          for (let k = 1; k < 6; k++) {
            const dx = 0.48 * aw * cos((k * PI) / 6),
              dy = 1.74 * sin((k * PI) / 6);
            part(
              brass,
              ax + dx / 2,
              3.06 + dy / 2,
              0.399,
              0.048,
              hypot(dx, dy),
              0.064,
              cube,
              -Math.atan2(dx, dy),
            );
          }
          part(copper, ax, 3.06, 0.46, aw * 0.42, 1.5, 0.64, arch);
          part(ivory, ax, 3.06, 0.38, aw, 3.58, 0.99, arch);
          for (const s of [-1, 1]) {
            part(
              limestone,
              ax + s * aw * 0.5,
              1.55,
              0.42,
              0.43,
              3.1,
              0.68,
              post,
            );
            for (const y of [0.36, 3.05])
              part(ivory, ax + s * aw * 0.5, y, 0.42, 0.64, 0.31, 0.78);
          }
          part(brass, ax, 1.5, 0.36, 0.07, 3, 0.06);
          part(ivory, ax, 4.83, 0.46, 0.31, 0.54, 0.38);
          if (rear ? i % 3 === 1 : i % 2 === 0) {
            part(
              i % 4 === 0 ? copper : limestone,
              ax,
              3.13,
              1.16,
              aw,
              0.13,
              1.96,
              cube,
              0,
              0.23,
            );
            part(litGold, ax, 2.86, 2.04, aw, 0.049, 0.06);
          }
          part(stucco, ax, top + 1, -1.23, 1.52, 2, 1.73);
          part(windowMat, ax, top + 1.28, -0.34, 0.94, 1.13, 0.044);
          gable(ax, top + 1.99, -1.2, 1.82, 0.84, 2, slate);
        }
      }
      frame.copy(frontFrame);
      // Cast iron rain leaders with collars and a stone splash plinth.
      const drain = x + w * 0.5 - 0.22;
      part(iron, drain, top * 0.5, 0.57, 0.13, top, 0.13, post);
      for (let y = 0.6; y < top; y += 3.79)
        part(brass, drain, y, 0.57, 0.19, 0.09, 0.19, post);
      part(ashlar, drain, 0.28, 0.51, 0.44, 0.56, 0.5);
      const bays = Math.max(2, Math.floor(w / 2.22));
      for (let j = 0; j < bays; j++)
        for (let f = 0; f < stories; f++) {
          const bx = x + ((j + 0.5) / bays - 0.5) * (w - 1.09);
          bay(
            bx,
            7.42 + 3.79 * f,
            0,
            1.28,
            f === 0 ? 2.29 : 2.03,
            f === 0 ? 3 : f === stories - 1 ? 0 : style,
          );
        }
      // Wrap the exposed gables around the side streets.
      if (i === 0 || i === n - 1) {
        const sign = i === 0 ? -1 : 1;
        const saved = frame.clone();
        frame
          .multiply(
            new T.Matrix4().makeTranslation(
              sign * width * 0.5,
              0,
              -depth * 0.5,
            ),
          )
          .multiply(new T.Matrix4().makeRotationY((sign * PI) / 2));
        for (let j = -1; j <= 1; j++) {
          const u = j * depth * 0.27;
          for (let f = 0; f < stories; f++)
            bay(u, 7.42 + 3.79 * f, 0, 1.27, 2.1, 0);
          bay(u, 2.6, 0, 1.8, 3.25, 1);
        }
        for (const y of [5.26, top - 0.42, top])
          part(ivory, 0, y, 0, depth, 0.34, 0.75);
        frame.copy(saved);
      }
      {
        const id =
            first + (row === 0 || row === 3 || row === 4 ? n - 1 - i : i),
          dukes = first === 14 && i >= 5 && i <= 11;
        const gold = id % 3 === 0 || dukes ? brass : limestone;
        const cap = heights[i];
        // Carved aprons over the shop arches and a baluster course.
        for (let j = 0; j < shops; j++) {
          const cx = x + w * ((j + 0.5) / shops - 0.5);
          part(copper, cx, 4.68, 0.63, 0.65, 0.76, 0.19, sphere);
          part(brass, cx, 4.68, 0.76, 0.61, 0.7, 2.6, halo);
          for (let k = -2; k <= 2; k++)
            part(ivory, cx + k * 0.28, 5.69, 0.6, 0.137, 0.62, 0.135, post);
        }
        part(ivory, x, 6.04, 0.61, w, 0.11, 0.23);
        // Projecting entablatures, paired pilasters and gilded volutes.
        for (let b = 0; b <= bays; b++) {
          const px = x + (b / bays - 0.5) * (w - 1.09);
          part(gold, px, (top + 5.6) * 0.5, 0.37, 0.16, top - 5.6, 0.21, post);
          for (const y of [5.8, top - 0.72]) {
            part(ivory, px, y, 0.38, 0.39, 0.29, 0.4);
            part(brass, px, y + 0.14, 0.39, 0.44, 0.074, 0.44);
          }
        }
        for (let k = 1; k < stories; k++) {
          const y = 5.5 + k * 3.79;
          part(gold, x, y, 0.32, w, 0.18, 0.45);
          for (let j = 0; j < bays; j++) {
            const a = x + ((j + 0.5) / bays - 0.5) * (w - 1.09);
            part(brass, a, y + 0.31, 0.27, 1.06, 0.37, 0.11);
            part(gold, a, y + 0.31, 0.39, 0.43, 0.43, 0.18, sphere);
          }
        }
        part(brass, x, top - 0.07, 0.62, w, 0.12, 0.18);
        // Guild-specific rooflines from the municipal facade descriptions.
        const height = cap - top;
        if (id === 1 || id === 9) {
          const radius = w * 0.36,
            seat = top + height * 0.27;
          part(
            ashlar,
            x,
            top + height * 0.13,
            -3,
            w * 0.84,
            height * 0.26,
            5.9,
          );
          for (const k of [-1, 1]) {
            for (let j = 0; j < 10; j++)
              part(
                ivory,
                x + w * (j / 10 - 0.46),
                top + 0.61,
                k * 0.15,
                0.11,
                1.09,
                0.11,
                post,
              );
            part(ivory, x, top + 1.19, k * 0.15, w, 0.17, 0.23);
          }
          part(
            copper,
            x,
            seat,
            -3,
            2 * radius,
            height * 0.92,
            2 * radius,
            sphere,
          );
          for (let k = 0; k < 12; k++) {
            const angle = (k * tau) / 12;
            part(
              brass,
              x + radius * 0.88 * sin(angle),
              seat + 0.19 * height,
              -3 + radius * 0.88 * cos(angle),
              0.13,
              0.18 * height,
              0.13,
              post,
            );
          }
          part(
            iron,
            x,
            seat + height * 0.51,
            -3,
            1.26,
            height * 0.21,
            1.26,
            post,
          );
          for (let k = 0; k < 8; k++) {
            const a = (k * PI) / 4;
            part(
              ivory,
              x + 0.64 * sin(a),
              seat + height * 0.51,
              -3 + 0.64 * cos(a),
              0.11,
              height * 0.21,
              0.11,
              post,
            );
          }
          part(
            copper,
            x,
            seat + height * 0.7,
            -3,
            1.92,
            height * 0.21,
            1.92,
            cone,
          );
          finial(x, seat + height * 0.79, -3, 1.64);
        } else if (id === 4 || id === 25) {
          gable(
            x,
            top + 0.23,
            0.19,
            w,
            Math.min(3.3, height * 0.6),
            0.87,
            limestone,
          );
          part(copper, x, top + 1.03, 0.81, 1.13, 1.13, 0.13, disk);
          part(brass, x, top + 1.03, 0.89, 1.17, 1.17, 1.7, halo);
          for (let k = 0; k < 12; k++) {
            const a = (k * PI) / 6;
            part(
              brass,
              x - 0.26 * sin(a),
              top + 1.03 + 0.26 * cos(a),
              0.92,
              0.094,
              0.44,
              0.12,
              sphere,
              a,
            );
          }
          for (const d of [-1, 1])
            for (let k = 0; k < 7; k++)
              part(
                ivory,
                x + d * (0.81 + k * 0.36),
                top + 0.93 - 0.091 * k,
                0.88,
                0.44,
                0.14,
                0.17,
                sphere,
                d * 0.55,
              );
          for (const dir of [-1, 1]) finial(x + dir * w * 0.45, top, 0, 1.26);
        } else if (id === 31 || id === 32) {
          part(stucco, x, top + 1.1, -1.66, w * 0.45, 2.2, 3.45);
          bay(x, top + 1.13, 0.12, 1.1, 1.6, 0);
          gable(x, top + 2.26, 0.22, w * 0.55, 1, 0.69, ivory);
        } else if (dukes) {
          if (i === 8)
            gable(x, top + 0.62, 0.16, w * 3.12, 3.9, 1.24, limestone);
          for (const dir of [-1, 1]) {
            part(
              limestone,
              x + dir * w * 0.31,
              top + 0.34,
              0.33,
              0.52,
              0.76,
              0.67,
            );
            part(
              brass,
              x + dir * w * 0.31,
              top + 1,
              0.33,
              0.51,
              0.65,
              0.46,
              sphere,
            );
          }
        } else {
          const rise = cap - top;
          const levels = [5, 8, 10, 24, 29, 33].includes(id)
            ? 16
            : id % 2
              ? 4
              : 7;
          for (let j = 0; j < levels; j++) {
            const t = j / levels,
              ww =
                w *
                (levels === 16
                  ? 0.54 + 0.33 * cos(t * PI) + 0.07 * cos(t * 3 * PI)
                  : 0.92 - 0.68 * Math.pow(t, 0.64)),
              dy = (rise * 0.77) / levels;
            part(
              stucco,
              x,
              top + dy * (j + 0.5),
              0.09,
              ww,
              dy + 0.02,
              0.66,
              cube,
              0,
              0,
              tint,
            );
            part(gold, x, top + dy * (j + 1), 0.12, ww + 0.21, 0.094, 0.89);
          }
          for (const dir of [-1, 1]) {
            const px = x + w * 0.304 * dir;
            part(brass, px, top + 0.8, 0.63, 1.21, 1.21, 1, halo);
            part(brass, px, top + 0.8, 0.65, 0.38, 0.38, 0.16, sphere);
            finial(x + dir * w * 0.44, top, 0, 1.76);
          }
          // Oval attic lights, with recessed glazing and radial muntins.
          const cy = top + rise * 0.32;
          part(windowMat, x, cy, 0.61, 1.56, 1.9, 0.1, disk);
          for (let k = 0; k < 8; k++) {
            const angle = (k * PI) / 4;
            part(
              brass,
              x - 0.39 * sin(angle),
              cy + 0.47 * cos(angle),
              0.73,
              0.052,
              0.89,
              0.076,
              cube,
              angle,
            );
          }
          part(brass, x, cy, 0.79, 0.41, 0.41, 0.19, sphere);
          for (const direction of [-1, 1]) {
            for (let j = 0; j < 9; j++) {
              const a = j * 0.37;
              part(
                iron,
                x + direction * (1.01 + 0.57 * sin(a)),
                cy + 0.55 * cos(a),
                0.51,
                0.18,
                0.29,
                0.16,
                sphere,
                -direction * a,
              );
            }
          }
          part(gold, x, top + rise * 0.32, 0.69, 1.62, 1.94, 0.84, halo);
          if (id % 3 === 1)
            part(
              gold,
              x,
              top + rise * 0.76,
              0.26,
              w * 0.5,
              rise * 0.36,
              1,
              arch,
            );
          else
            gable(
              x,
              top + rise * 0.76,
              0.15,
              w * 0.51,
              rise * 0.17,
              1.09,
              limestone,
            );
          finial(x, top + rise * 0.91, 0.12, rise * 0.14);
          if (id === 8)
            for (let j = 0; j < 8; j++) {
              const a = (j * PI) / 4;
              part(
                brass,
                x - 0.37 * sin(a),
                cap + 0.56 + 0.37 * cos(a),
                0.25,
                0.27,
                0.79,
                0.23,
                cone,
                a,
              );
            }
          if (id === 13)
            for (let j = -2; j <= 2; j++) {
              const px = x + j * w * 0.18;
              part(ivory, px, top + 0.17, 0.87, 0.81, 0.46, 0.42, sphere);
              part(ivory, px, top + 0.59, 0.87, 0.43, 0.56, 0.4, sphere);
            }
        }
      }
    }
  }
  // Warm stone ribs, paired lancets, recessed galleries and an octagonal
  // open lantern distinguish the two civic buildings from the guild rows.
  trim = 0xffffff;
  function pinnacle(x: number, y: number, z: number, r: number, h: number) {
    part(limestone, x, y + h * 0.21, z, r, 0.42 * h, r, post);
    part(ivory, x, y + 0.41 * h, z, r * 1.22, 0.13, r * 1.22);
    part(slate, x, y + h * 0.69, z, r * 1.07, h * 0.58, r * 1.07, cone);
    finial(x, y + 0.97 * h, z, h * 0.14);
  }
  function gothic(x: number, y: number, z: number, w: number, h: number) {
    part(shadow, x, y + h * 0.41, z, w, h * 0.82, 0.15);
    part(shadow, x, y + h * 0.82, z + 0.08, w, h * 0.33, 1, semi);
    part(ivory, x, y + h * 0.82, z + 0.14, w, h * 0.33, 0.69, arch);
    for (const side of [-1, 1]) {
      part(
        windowMat,
        x + side * w * 0.217,
        y + 0.395 * h,
        z + 0.09,
        0.39 * w,
        0.74 * h,
        0.05,
      );
      part(
        ivory,
        x + side * w * 0.47,
        y + 0.4 * h,
        z + 0.18,
        0.094,
        0.81 * h,
        0.19,
      );
      part(
        limestone,
        x + side * w * 0.217,
        y + 0.77 * h,
        z + 0.16,
        w * 0.43,
        h * 0.17,
        0.38,
        arch,
      );
    }
    part(iron, x, y + h * 0.43, z + 0.18, w, 0.057, 0.06);
    part(ivory, x, y + h * 0.41, z + 0.19, 0.078, h * 0.82, 0.12);
    part(ivory, x, y + h * 0.877, z + 0.17, w * 0.26, w * 0.26, 0.7, halo);
  }
  function hall(king: boolean) {
    const site = hallSites[king ? 1 : 0],
      w = site.width,
      n = king ? 11 : 21,
      top = king ? 16 : 18,
      depth = site.depth;
    facade(site.x, site.z, king ? PI : 0);
    part(ashlar, 0, top / 2, -depth / 2, w, top, depth);
    part(slate, 0, top + 4.6, -depth / 2, w + 0.6, 9.4, depth + 0.6, pyramid);
    // A pitched ridge runs the full length of each wing.
    for (const side of [-1, 1])
      part(
        slate,
        0,
        top + 4.35,
        -depth / 2 + (side * depth) / 4,
        w + 0.5,
        0.23,
        hypot(8.7, depth / 2) + 0.5,
        cube,
        0,
        side * Math.atan2(8.7, depth / 2),
      );
    part(iron, 0, top + 8.74, -depth / 2, w, 0.18, 0.24);
    const face = frame.clone();
    frame
      .multiply(new T.Matrix4().makeTranslation(0, 0, -depth))
      .multiply(new T.Matrix4().makeRotationY(PI));
    for (const y of [0.29, 5.18, 5.51, 10.49, top - 0.42, top])
      part(ivory, 0, y, 0.18, w, 0.22, 0.78);
    for (let i = 0; i < n; i++) {
      const x = ((i - (n - 1) / 2) * w) / n;
      if (Math.abs(i - (n - 1) / 2) <= 1) {
        part(shadow, x, 1.63, 0.15, 2.45, 3.26, 0.23);
        fittings.add(
          "door_centered_large_01",
          frame,
          x,
          0.02,
          0.32,
          1.04,
          1.12,
        );
        part(windowMat, x, 3.18, 0.31, 2.43, 2.85, 1, semi);
        part(ivory, x, 3.18, 0.39, 2.51, 2.91, 0.82, arch);
        part(brass, x, 3.18, 0.45, 2.48, 0.12, 0.16);
        part(copper, x, 4.85, 0.92, w / n, 0.16, 1.97, cube, 0, 0.13);
        part(brass, x, 4.73, 1.89, w / n, 0.14, 0.08);
      } else gothic(x, 0.31, 0.14, 2.26, 4.55);
      gothic(x, 5.84, 0.14, 2.07, 4.22);
      gothic(x, 10.89, 0.14, 2.02, top - 11.53);
      if (i % 2 === 0) {
        part(limestone, x, top + 1.41, -1.31, 1.52, 2.74, 2.72);
        gothic(x, top + 0.69, 0.17, 1.08, 1.83);
        gable(x, top + 2.77, -1.26, 1.77, 1.29, 2.89, slate);
      }
    }
    for (let i = 0; i <= n; i++) {
      const x = ((i - n / 2) * w) / n;
      part(ashlar, x, top / 2, 0.34, 0.43, top, 0.72);
      for (const y of [0.55, 5.34, 10.5, top - 0.25])
        part(ivory, x, y, 0.42, 0.65, 0.32, 0.89);
      pinnacle(x, top, 0.41, 0.48, i % 2 ? 1.65 : 2.63);
    }
    // The Town Hall projects five metres beyond the neighbouring roofs.
    if (!king)
      for (const side of [-1, 1]) {
        frame
          .copy(face)
          .multiply(
            new T.Matrix4().makeTranslation((side * w) / 2, 0, -depth + 2.5),
          )
          .multiply(new T.Matrix4().makeRotationY((side * PI) / 2));
        for (const y of [0.31, 5.7, 10.96])
          gothic(0, y, 0.18, 2.43, y > 10 ? 6.18 : 4.37);
        for (const y of [0.27, 5.35, 10.52, top - 0.21])
          part(ivory, 0, y, 0.24, 5, 0.26, 0.79);
        for (const x of [-1.85, 1.85])
          part(limestone, x, top * 0.5, 0.13, 0.34, top, 0.47);
      }
    frame.copy(face);
    for (const y of [0.32, 5.2, 5.52, 10.53, top - 0.42, top])
      part(ivory, 0, y, 0.47, w + 0.5, 0.21, 1.33);
    for (let i = 0; i < n; i++) {
      const x = ((i - (n - 1) / 2) * w) / n;
      for (const [y, h] of [
        [0.3, 4.72],
        [5.7, 4.37],
        [10.86, top - 11.49],
      ]) {
        gothic(x, y, 0.16, 2.34, h);
        if (y < 1 || king) {
          part(ashlar, x - 1.44, y + h * 0.45, 1, 0.39, h * 0.91, 0.66);
          part(ivory, x, y + h * 0.68, 1, 2.95, h * 0.62, 1.6, arch);
          part(limestone, x - 1.44, y + 0.18, 1, 0.64, 0.45, 0.78);
        }
      }
      for (let k = 0; k < 2; k++) {
        const px = x - 1.46 + k * 1.48;
        pinnacle(px, top, 0.34, 0.23, k ? 1.1 : 2.35);
        for (const y of [5.46, 10.59]) {
          part(ivory, px, y + 0.31, 0.93, 0.17, 0.71, 0.21, post);
          part(limestone, px + 0.74, y + 0.7, 0.93, 1.51, 0.1, 0.17);
          part(ivory, px + 0.74, y + 0.36, 0.91, 0.63, 0.6, 1, halo);
        }
      }
      part(ivory, x - 1.44, 11.6, 0.41, 0.25, 12.2, 0.6);
      for (const y of [6.47, 12.1]) {
        part(limestone, x - 1.44, y, 0.85, 0.55, 0.2, 0.6);
        part(ivory, x - 1.44, y + 0.76, 0.85, 0.42, 1.33, 0.37, cone);
        part(ivory, x - 1.44, y + 1.43, 0.85, 0.29, 0.35, 0.31, sphere);
        pinnacle(x - 1.44, y + 1.81, 0.85, 0.54, 1.21);
      }
      for (let j = 0; j < 3; j++) {
        if (j === 2 && i % 2) continue;
        const z = (-(1.1 + 2.38 * j) * depth) / 18,
          y = top + 1.3 + 2.28 * j;
        part(limestone, x, y, z, 1.16, 1.54, 2.4);
        part(shadow, x, y, z + 1.23, 0.74, 1.2, 0.1);
        gable(x, y + 0.76, z, 1.45, 1.15, 2.68, slate);
      }
    }
    for (const side of [-1, 1]) {
      const x = side * (w / 2 - 0.54);
      part(ashlar, x, top / 2, 0, 1.88, top, 2.24, post);
      for (const y of [1, 5.25, 10.5, top - 0.12]) {
        part(ivory, x, y, 0, 2.13, 0.25, 2.48, post);
        part(limestone, x, y - 0.29, 0, 2.01, 0.16, 2.38, post);
      }
      for (const q of [-1, 1])
        part(
          ivory,
          x + 0.56 * q,
          top * 0.52,
          0.83,
          0.16,
          top * 0.96,
          0.24,
          post,
        );
      pinnacle(x, top, 0, 2.6, king ? 12 : 16);
      for (const z of [-depth, 0]) {
        if (z) {
          for (const y of [top + 0.38, top + 4.45, top + 7.14])
            part(ivory, x, y, z - 0.12, 1.48, 0.21, 0.44);
          frame
            .multiply(new T.Matrix4().makeTranslation(x, 0, z))
            .multiply(new T.Matrix4().makeRotationY(PI));
          for (const y of [top + 0.71, top + 4.74])
            gothic(0, y, 0.15, 0.75, 2.11);
          frame.copy(face);
          pinnacle(x, top + 7.28, z + 0.37, 1.24, 3.37);
        }
        part(
          ashlar,
          x,
          top + 3.6,
          z + ((z ? 1 : -1) * depth) / 4,
          1.2,
          7.3,
          depth / 2,
        );
        gable(x, top + 7.25, -depth / 2, depth * 0.13, 1.65, 1.2, slate);
      }
    }
    const x = king ? 0 : -3.1;
    part(ashlar, x, top * 0.5, 0, king ? 7 : 8.2, top, 4);
    for (const y of [0.25, 6.3, 12.14]) {
      for (const j of [-1, 0, 1]) gothic(x + j * 2, y, 2.13, 1.73, 5.25);
      part(ivory, x, y + 5.47, 2, 8.15, 0.33, 1.25);
    }
    if (king) {
      gable(x, top, 1, 10, 9, 3, ashlar);
      gothic(x, top, 2.6, 2.54, 5);
      pinnacle(x, top + 7, -1, 3.1, 11.65);
      for (const j of [-1, 1]) pinnacle(x + 4 * j, top, 2, 0.96, 9.3);
      return;
    }
    for (const [y, h, w] of [
      [18, 12, 8.6],
      [30, 12, 7.7],
      [42, 11, 6.5],
      [53, 11, 5.45],
      [64, 9, 4.45],
    ]) {
      if (y < 42) {
        part(ashlar, x, y + h / 2, -1, w + 1, h, w + 1);
        for (const f of [0, 0.09, 0.94, 1])
          part(limestone, x, y + h * f, -1, w + 1.68, 0.29, w + 1.68);
        for (let k = 0; k < 4; k++) {
          const keep = frame.clone();
          frame
            .multiply(new T.Matrix4().makeTranslation(x, 0, -1))
            .multiply(new T.Matrix4().makeRotationY((k * PI) / 2));
          for (const j of [-1, 0, 1]) {
            gothic(j * w * 0.275, y + 1.6, w * 0.5 + 0.58, w * 0.21, h * 0.73);
            part(
              ivory,
              j * w * 0.275,
              y + 0.64,
              w * 0.5 + 0.77,
              w * 0.22,
              0.6,
              0.19,
            );
          }
          const a = w * 0.5 + 0.4;
          part(limestone, a, y + h / 2, a, 0.78, h, 0.78);
          pinnacle(a, y + h - 0.42, a, 1.29, y === 30 ? 8 : 4);
          frame.copy(keep);
        }
        continue;
      }
      part(shadow, x, y + h * 0.5, -1, w * 0.87, h, w * 0.87, post);
      for (const f of [0, 0.11, 0.92, 1])
        part(ivory, x, y + h * f, -1, w * 1.18, 0.35, w * 1.18, post);
      for (let j = 0; j < 8; j++) {
        const a = (j * PI) / 4,
          px = x + sin(a) * w * 0.49,
          z = -1 + cos(a) * w * 0.49;
        part(ivory, px, y + h / 2, z, 0.38, h, 0.38, post);
        pinnacle(px, y + h * 0.82, z, 0.67, 4.7);
        const keep = frame.clone();
        frame
          .multiply(new T.Matrix4().makeTranslation(x, 0, -1))
          .multiply(new T.Matrix4().makeRotationY(a + PI / 8));
        gothic(0, y + 1.35, w * 0.44, w * 0.27, h * 0.72);
        frame.copy(keep);
      }
    }
    // Openwork ribs and small crockets break up the copper spire.
    for (let i = 0; i < 8; i++) {
      const saved = frame.clone();
      frame
        .multiply(new T.Matrix4().makeTranslation(x, 0, -1))
        .multiply(new T.Matrix4().makeRotationY((i * PI) / 4));
      part(ivory, 0, 83, 1.14, 0.093, 20.11, 0.11, cube, 0, -0.111);
      for (let j = 0; j < 10; j++) {
        const z = 2.35 - 0.204 * j;
        part(brass, 0, 73.5 + 1.81 * j, z, 0.21, 0.35, 0.21, cone, 0, 0.47);
      }
      pinnacle(0, 72, 2.41, 0.65, 4.53);
      frame.copy(saved);
    }
    part(copper, x, 83, -1, 4.46, 20, 4.46, cone);
    for (let j = 0; j < 11; j++)
      part(
        brass,
        x,
        73 + j * 1.8,
        -1,
        4.58 - j * 0.4,
        0.12,
        4.58 - j * 0.4,
        post,
      );
    finial(x, 92, -1, 4);
    for (const side of [-1, 1])
      part(
        brass,
        x + 0.46 * side,
        94.7,
        -1,
        0.33,
        1.5,
        0.19,
        cube,
        -side * 0.78,
      );
  }
  hall(false);
  hall(true);
  facade(0, 0);
  const paving = scan("patterned_cobblestone", 2.5, 0xd5d2cd);
  for (const map of [paving.map, paving.normalMap, paving.roughnessMap])
    map!.repeat.set(150, 150);
  const ground = mesh(
    p,
    curve(new T.PlaneGeometry(452, 452, 1, 116).rotateX(-PI / 2)),
    paving,
    0,
    0.028,
    0,
  );
  paving.roughness = 1;
  paving.polygonOffset = true;
  paving.polygonOffsetFactor = -1;
  paving.polygonOffsetUnits = -2;
  paving.onBeforeCompile = (s) => {
    s.uniforms.courtDay = climate.daylight;
    s.uniforms.frontTime = climate.frontTime;
    s.uniforms.reflectedCourt = { value: mirror };
    s.uniforms.reflectedView = { value: projection };
    s.vertexShader =
      "varying vec4 wetView;uniform mat4 reflectedView;varying vec2 court;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncourt=position.xz;wetView=reflectedView*modelMatrix*vec4(position,1.);",
      );
    s.fragmentShader =
      moistureShader +
      "uniform float courtDay;varying vec4 wetView;uniform sampler2D reflectedCourt;varying vec2 court;\n" +
      noise +
      "\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    float rim=length(court-vec2(${fountainX}.,5.))-6.4;
    vec2 edge=vec2(${halfX}.,${halfZ}.)-abs(court);
    float wall=min(edge.x,edge.y);
    float channel=abs(wall-5.2);
    float strip=1.-smoothstep(.16,.21,channel);
    float drain=1.-smoothstep(.018,.046,abs(channel-.18));
    vec2 st=court+vec2(.05*fb(court*2.));
    vec2 rainfall=moisture(court+vec2(${plaza.x.toFixed(1)},${plaza.z.toFixed(1)}));
    float row=round((court.y-1.)/5.2);
    if(abs(row)>=2.&&abs(row)<=4.)rainfall*=smoothstep(1.64,2.26,length(vec2(abs(court.x)-${cafeX}.,court.y-1.-row*5.2)));
    float wet=rainfall.x*(fb(st*vec2(.47,.18))+.09);
    float occlusion=.46+.54*smoothstep(.08,2.1,abs(wall-.28));
    vec2 foot=vec2(abs(court.x)-${lampX}.,mod(court.y+6.,12.)-6.);
    vec2 gallery=vec2(mod(court.x+8.,16.)-8.,abs(court.y)-${halfZ - 10}.);
    float lampDistance=min(abs(court.y)<78.?dot(foot,foot):1000.,abs(court.x)>8.&&abs(court.x)<120.?dot(gallery,gallery):1000.);
    vec2 innerPost=abs(court)-vec2(67.,43.);
    lampDistance=min(lampDistance,dot(innerPost,innerPost));
    occlusion*=1.-.82*exp(-lampDistance*4.);
    float index=clamp(floor((court.y-1.)/5.2+.5),-4.,4.);
    vec2 cafe=vec2(abs(court.x)-${cafeX}.,court.y-1.-index*5.2);
    float tables=step(1.5,abs(index))*exp(-dot(cafe,cafe)*.49);
    float chair=exp(-24.*pow(abs(length(cafe)-1.),2.))*exp(-23.*pow(min(abs(cafe.x),abs(cafe.y)),2.));
    occlusion*=1.-clamp(tables*(.84+.42*chair),0.,.93);
    diffuseColor.rgb*=occlusion;
    float under=step(1.5,abs(index))*exp(-dot(cafe,cafe)*.32);
    occlusion*=1.-under*.63;
    float nearLight=exp(-.13*max(0.,wall));
    float beam=pow(.5+.5*cos((edge.x<edge.y?court.y:court.x)*2.03+wet*.92),3.);
    float halo=exp(-.065*lampDistance);
    diffuseColor.rgb*=vec3(.79,.84,.94)*(1.06-.41*wet)*(.34+.66*smoothstep(0.,1.4,rim));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.264,.22),strip*.68)*(1.-.76*drain);
    totalEmissiveRadiance+=vec3(1.,.63,.29)*((.42-.39*courtDay)*halo+nearLight*(.09+.26*beam)*wet)*smoothstep(-.7,1.,wall);
    vec2 brick=vec2(court.x*4.7,court.y*6.4);
    brick.x+=.5*mod(floor(brick.y),2.);
    vec2 bevel=abs(fract(brick)-.5);
    float stone=1.-smoothstep(.397,.49,max(bevel.x,bevel.y)+.036*(n(st*56.)-.5));
    float granite=hash(floor(brick));
    float setts=mix(.81,stone,1.-smoothstep(.18,.88,length(fwidth(brick))));
    diffuseColor.rgb*=(.51+.72*setts)*(.72+.44*granite);
    vec2 offset=vec2(granite-.5,n(st*37.)-.5);
    if(rainfall.y>0.&&wetView.w<18.)offset+=impact(court)*rainfall.y*.74*(1.-smoothstep(6.,18.,wetView.w));
    // Fade before the reflection pass stops at 180 m. A cached camera
    // matrix otherwise paints a diagonal seam across high aerial shots.
    float reflectionWeight=1.-smoothstep(100.,175.,cameraPosition.y);
    vec2 uv=wetView.xy/max(.001,wetView.w)*.5+.5;
    vec2 border=min(uv,1.-uv);
    reflectionWeight*=smoothstep(0.,.035,min(border.x,border.y))*step(.01,wetView.w);
    vec3 reflected=texture2D(reflectedCourt,clamp(uv+offset*vec2(.012,.048),.001,.999)).rgb;
    totalEmissiveRadiance+=reflectionWeight*min(reflected,vec3(1.8))*setts*rainfall.x*(.027+.37*smoothstep(.32,.76,wet))*occlusion+.009*wet;

   `,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      "#include <roughnessmap_fragment>\nroughnessFactor=mix(.96,.29,clamp(wet,0.,1.));",
    );
  };
  const marble = turned([
    [0, 0.75],
    [0.65, 0.75],
    [0.684, 0.765],
    [0.695, 0.785],
    [0.695, 0.809],
    [0.68, 0.829],
    [0.665, 0.833],
    [0, 0.833],
  ]);
  const stem = turned([
    [0, 0.035],
    [0.35, 0.035],
    [0.355, 0.067],
    [0.342, 0.085],
    [0.29, 0.099],
    [0.18, 0.125],
    [0.119, 0.17],
    [0.11, 0.215],
    [0.074, 0.236],
    [0.053, 0.31],
    [0.047, 0.545],
    [0.068, 0.63],
    [0.135, 0.712],
    [0.29, 0.736],
    [0.29, 0.758],
    [0, 0.758],
  ]);
  const cushion = turned([
    [0, 0.42],
    [0.207, 0.42],
    [0.225, 0.436],
    [0.23, 0.464],
    [0.217, 0.487],
    [0.16, 0.495],
    [0, 0.496],
  ]);
  const cane = new T.MeshStandardMaterial({ color: 0x743b1d, roughness: 0.38 });
  const hoop = bent(
    0.019,
    [-0.17, 0.422, 0.111],
    [-0.203, 0.74, 0.167],
    [-0.157, 0.891, 0.201],
    [0, 0.934, 0.228],
    [0.157, 0.891, 0.201],
    [0.203, 0.74, 0.167],
    [0.17, 0.422, 0.111],
  );
  const inner = bent(
    0.013,
    [-0.095, 0.43, 0.177],
    [-0.134, 0.714, 0.201],
    [0, 0.83, 0.226],
    [0.134, 0.714, 0.201],
    [0.095, 0.43, 0.177],
  );
  const legs = [-1, 1].map((d) =>
    bent(
      0.018,
      [-0.19, 0.03, 0.189 * d],
      [-0.16, 0.292, 0.157 * d],
      [-0.133, 0.416, 0.142 * d],
      [0.133, 0.416, 0.142 * d],
      [0.16, 0.292, 0.157 * d],
      [0.19, 0.03, 0.189 * d],
    ),
  );
  const bead = new T.TorusGeometry(0.687, 0.009, 8, 56),
    welt = new T.TorusGeometry(0.228, 0.005, 6, 40);
  const saucer = turned([
    [0, 0],
    [0.052, 0],
    [0.083, 0.01],
    [0.087, 0.017],
    [0.077, 0.018],
    [0.05, 0.008],
    [0, 0.008],
  ]);
  const pastry = bent(
    0.018,
    [-0.05, 0.02, 0],
    [-0.032, 0.025, 0.035],
    [0, 0.026, 0.044],
    [0.032, 0.025, 0.035],
    [0.05, 0.02, 0],
  );
  const crust = new T.MeshStandardMaterial({ color: 0xd88a39 });
  const contact = new T.MeshBasicMaterial({
    color: 0x130e12,
    transparent: true,
    opacity: 0.71,
    depthWrite: false,
  });
  contact.onBeforeCompile = (s) => {
    s.fragmentShader =
      "varying vec2 footUV;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `diffuseColor.a*=pow(max(0.,1.-4.*dot(footUV-.5,footUV-.5)),2.);`,
      );
    s.vertexShader =
      "varying vec2 footUV;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    footUV=uv;`,
      );
  };
  const penumbra = new T.PlaneGeometry();
  // Walkway lamps, tables and canvas parasols.
  for (const side of [-1, 1]) {
    function lantern(x: number, z: number) {
      part(iron, x, 2.49, z, 0.14, 5, 0.14, post);
      part(copper, x, 0.44, z, 0.53, 0.88, 0.53, post);
      for (const j of [-1, 0, 1]) {
        const y = 5.2 - 0.44 * abs(j),
          a = x + j * 0.68;
        part(iron, x + j * 0.34, 4.35, z, 0.092, 0.98, 0.09, cube, -j * 1.04);
        part(light, a, y, z, 0.35, 0.66, 0.35, post);
        part(iron, a, y + 0.45, z, 0.57, 0.32, 0.57, cone);
        part(brass, a, y - 0.35, z, 0.41, 0.13, 0.41, post);
        lampGlows.push(flare(detail, a, y, z + 0.14, 0xffb14c, 3.4, 0.5));
        for (const dx of [-0.145, 0.145])
          part(iron, a + dx, y, z, 0.024, 0.66, 0.024, post);
        part(iron, a, y + 0.33, z, 0.46, 0.055, 0.46, post);
      }
    }
    for (const z of [-43, 43]) lantern(side * 67, z);
    for (let i = -6; i <= 6; i++) lantern(side * lampX, i * 12);
    for (let i = -7; i <= 7; i++)
      if (i !== 0) lantern(i * 16, side * (halfZ - 10));
    for (let i = -4; i <= 4; i++) {
      if (abs(i) < 2) continue;
      const x = side * cafeX,
        z = 5.2 * i + 1;
      // Ribbed fabric canopy, cast-iron pedestal and bentwood chairs.
      part(contact, x, 0.046, z, 4.6, 4.6, 1, penumbra, 0, -PI / 2);
      const umbrella = i % 2 ? copper : ivory;
      const parasolTop = 3.14 + 0.1 * cos(i * 2);
      part(iron, x, parasolTop * 0.5, z, 0.056, parasolTop, 0.056, post);
      part(brass, x, parasolTop + 0.07, z, 0.12, 0.19, 0.12, sphere);
      for (let k = 0; k < 8; k++) {
        facade(x, z, (k * PI) / 4);
        part(
          iron,
          0,
          parasolTop - 0.35,
          2.24 * 0.5,
          0.024,
          0.024,
          2.36,
          cube,
          0,
          0.299,
        );
        part(umbrella, 0, parasolTop - 0.77, 2.075, 1.73, 0.18, 0.028);
        part(brass, 0, parasolTop - 0.875, 2.078, 1.73, 0.028, 0.033);
      }
      facade(0, 0);
      part(umbrella, x, parasolTop - 0.34, z, 4.5, 0.68, 4.5, cone);
      part(iron, x, 0, z, 1, 1, 1, stem);
      part(limestone, x, 0, z, 1, 1, 1, marble);
      part(brass, x, 0.767, z, 1, 1, 1, bead, 0, PI / 2);
      for (let k = 0; k < 4; k++) {
        const { a, r, dx, dz, occupied } = seat(i, k);
        facade(x + dx, z + dz, a);
        part(contact, 0, 0.048, 0, 0.95, 0.95, 1, penumbra, 0, -PI / 2);
        part(copper, 0, 0, 0, 1, 1, 1, cushion);
        part(brass, 0, 0.47, 0, 1, 1, 1, welt, 0, PI / 2);
        for (const g of [hoop, inner, ...legs]) part(cane, 0, 0, 0, 1, 1, 1, g);
        if (occupied) {
          part(ivory, 0.14, 0.834, 0.58 - r, 1, 1, 1, saucer);
          part(ivory, -0.123, 0.834, 0.49 - r, 1.26, 1, 1.26, saucer);
          part(crust, -0.123, 0.847, 0.49 - r, 1, 1, 1, pastry);
        }
      }
      facade(0, 0);
    }
  }
  const travertine = scan("grey_plaster", 2.4, 0xb5ac99);
  for (const map of [
    travertine.map,
    travertine.normalMap,
    travertine.roughnessMap,
  ])
    map!.repeat.set(9, 1);
  travertine.normalScale.set(0.43, 0.43);
  travertine.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      noise +
      "\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
      vec2 band=vMapUv*vec2(6.,4.);
      float vein=abs(fb(band+fb(band*.47)*1.9)-.46);
      diffuseColor.rgb*=.57+.33*smoothstep(0.,.063,vein)+.19*n(band*8.);`,
      );
  };
  travertine.customProgramCacheKey = () => "basinStone";
  const rim = group(p, fountainX, 0, 5);
  rim.scale.setScalar(0.61);
  for (const [radius, height, y] of [
    [10.55, 0.14, 0.07],
    [10.18, 0.22, 0.2],
    [9.88, 0.32, 0.37],
    [10.08, 0.13, 0.57],
  ]) {
    mesh(
      rim,
      new T.TorusGeometry(radius, height, 8, 112),
      travertine,
      0,
      y,
      0,
    ).rotation.x = PI / 2;
  }
  for (const [w, y, h] of [
    [4, 0.68, 0.87],
    [3.6, 1.3, 0.32],
    [2.8, 1.72, 0.53],
    [2.1, 2.64, 1.4],
    [2.7, 3.38, 0.23],
  ])
    cyl(rim, travertine, 0, y, 0, w, w + 0.1, h);
  // Carved scalloped tazzas with a thin curtain spilling over each lip.
  for (const [y, r] of [
    [3.5, 3.45],
    [6.14, 1.97],
  ]) {
    const bowl = new T.LatheGeometry(
      [
        [0.02, -1.2],
        [r * 0.44, -1.01],
        [r * 0.84, -0.55],
        [r, -0.18],
        [r + 0.06, 0],
        [r, 0.13],
        [r - 0.16, 0.14],
        [r - 0.22, 0.05],
        [r * 0.65, -0.49],
        [0.02, -0.62],
      ].map(([x, z]) => new T.Vector2(x, z)),
      96,
    );
    mesh(rim, bowl, travertine, 0, y, 0);
    cyl(rim, copper, 0, y, 0, r - 0.16, r - 0.16, 0.07);
    cyl(rim, travertine, 0, y + 1, 0, r * 0.18, r * 0.32, 2);
    for (let j = 0; j < 32; j++) {
      const a = (j * PI) / 16;
      part(
        brass,
        fountainX + 0.61 * r * cos(a),
        0.61 * (y - 0.14),
        5 + 0.61 * r * sin(a),
        0.11,
        0.12,
        0.11,
        sphere,
      );
    }
    const spill = new T.CylinderGeometry(r + 0.03, r + 0.46, 2.82, 96, 1, true);
    mesh(
      rim,
      spill,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { t: time },
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 v;uniform float t;${noise}
      void main(){float f=fb(vec2(v.x*155.,sqrt(1.-v.y)*5.-t*5.));float j=.5+.5*cos(v.x*100.531);
      gl_FragColor=vec4(mix(vec3(.12,.34,.34),vec3(.95,.98,1.),f),smoothstep(.43,.82,f*.8+j*.35)*(.3+.58*v.y));}`,
      }),
      0,
      y - 1.39,
      0,
    );
  }
  const releasePortrait = socrates(rim, travertine, brass);
  for (const y of [4, 4.19, 5.32, 6.45, 7.86]) {
    mesh(
      rim,
      new T.TorusGeometry(
        (y < 6
          ? 0.18 + (0.14 * (5.5 - y)) / 2
          : 0.18 + (0.14 * (8.14 - y)) / 2) * (y < 6 ? 3.45 : 1.97),
        0.082,
        8,
        48,
      ),
      brass,
      0,
      y,
      0,
    ).rotation.x = PI / 2;
  }
  const water = basin(rim, mirror, projection, waves);
  const relief = facadeRelief();
  textures.push(relief.map);
  for (const batch of batches.values()) {
    if (batch.geo === cube || batch.geo === post)
      for (const placement of batch.matrices) relief.add(placement);
  }
  // Closely spaced grazing lights on masonry, with cooler shadowed recesses.
  for (const material of [ivory, limestone, ashlar, stucco, brass]) {
    const prior = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-flood";
    material.onBeforeCompile = (shader, renderer) => {
      prior(shader, renderer);
      shader.uniforms.courtDay = climate.daylight;
      shader.uniforms.streetDepth = { value: relief.map };
      shader.vertexShader =
        "varying vec3 facadePoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
      #ifdef USE_INSTANCING
        facadePoint=(instanceMatrix*vec4(position,1.)).xyz;
      #else
        facadePoint=position;
      #endif`,
        );
      shader.fragmentShader =
        facadeShader +
        "uniform float courtDay;varying vec3 facadePoint;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec3 f=facadePoint;
        float shade=arcadeShade(f);
        float station=f.x+f.z;
        float height=max(f.y-3.,0.);
        float pool=pow(.5+.5*cos(2.07*station),mix(6.,1.,smoothstep(0.,19.,height)));
        float warmth=.5+.5*sin(floor(station*.118)*41.7);
        vec3 lamp=mix(vec3(1.,.57,.23),vec3(1.,.87,.65),warmth);
        float uplight=.035+.88*pool*exp(-.14*abs(height-2.))+.21*exp(-.25*abs(f.y-15.));
        if(abs(f.x)>${halfX + 8}.||abs(f.z)>${halfZ + 8}.)uplight=.093+.28*exp(-.29*abs(f.y-3.2))*(.55+.45*cos(station*.72))+.09*exp(-.32*abs(f.y-14.));
        float grime=.81+.19*smoothstep(.04,2.1,f.y);
        diffuseColor.rgb*=grime*shade;
        totalEmissiveRadiance+=diffuseColor.rgb*lamp*uplight*(1.-.95*courtDay);
        diffuseColor.rgb*=mix(vec3(.18,.22,.29)+.24*uplight,vec3(1.08,1.06,1.04),courtDay);`,
        );
    };
  }
  for (const b of batches.values()) {
    const m = new T.InstancedMesh(b.geo, b.mat, b.matrices.length);
    b.matrices.forEach((matrix, i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(
        i,
        b.mat === lettering
          ? new T.Color().setRGB(b.colors[i], 1, 1)
          : new T.Color(b.colors[i]),
      );
    });
    (b.small ? detail : p).add(m);
  }
  fittings.load();
  return {
    update(camera: T.Vector3) {
      const distance = hypot(camera.x - plaza.x, camera.y, camera.z - plaza.z);
      p.visible = distance < 3600;
      detail.visible = distance < 350;

      water.visible = distance < 540;
      if (detail.visible) {
        const day = climate.daylight.value;
        light.color.setHex(0xffd68a).lerp(dayGlass, day);
        for (const halo of lampGlows) halo.visible = day < 0.65;
      }
    },
    water,
    ground,
    dispose() {
      releasePortrait();
      fittings.cancel();
      for (const t of textures) t.dispose();
    },
  };
}
function basin(
  parent: T.Group,
  mirror: T.Texture,
  projection: T.Matrix4,
  waves: T.Texture,
) {
  const pool = group(parent);
  mesh(
    pool,
    new T.CircleGeometry(9.98, 128).rotateX(-PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        mirror: { value: mirror },
        projection: { value: projection },
        waves: { value: waves },
        t: time,
      },
      vertexShader: `varying vec2 q;varying vec4 proj;uniform mat4 projection;
 void main(){q=position.xz;proj=projection*modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float t;uniform sampler2D mirror,waves;varying vec2 q;varying vec4 proj;
 ${noise}${waveShader}
 void main(){
 float r=length(q), angle=mod(atan(q.y,q.x)+.261799,.523599)-.261799;
 vec2 radial=r*vec2(cos(angle),sin(angle))-vec2(7.6,0.);
 float d=length(radial);
 float surge=.5+.5*sin(t*6.+angle*3.);
 float sheet=r-3.93;
 vec2 slope=.63*waveSlope(q,q,.08,.5)+.085*sin(d*23.-8.*t)*exp(-d)*radial/(.05+d)
  +.054*sin(sheet*18.-6.*t)*exp(-abs(sheet)*.84)*q/max(r,.01);
 float foam=(exp(-d*3.6)+.43*exp(-6.*abs(sheet)))*(.54+.46*n(q*9.+t));
 vec3 c=texture2D(mirror,proj.xy/proj.w*.5+.5+.09*slope).rgb;
 gl_FragColor=vec4(mix(vec3(.012,.105,.103),c,.46)+foam*(.71+.29*surge)+.54*smoothstep(.105,.23,slope.y),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
    0,
    0.47,
    0,
  );
  const jet = new T.MeshPhysicalMaterial({
    color: 0xbceafa,
    transparent: true,
    opacity: 0.39,
    roughness: 0.14,
  });
  const drops = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    const arc = (u: number) =>
      new V(
        (3.5 + 4.1 * u) * cos(a),
        3.4 - 2.93 * u + 6 * u * (1 - u),
        (3.5 + 4.1 * u) * sin(a),
      );
    tube(
      pool,
      jet,
      Array.from({ length: 30 }, (_, j) => arc(j / 29)),
      0.033,
    );
    for (let j = 0; j < 284; j++) drops.push(a, j / 284, j * 42.33 + i * 37.1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(drops, 3));
  const spray = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { t: time },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float t; varying float opacity;
 void main(){
 float key=position.z;
 float u=fract(position.y+t*(.82+.04*sin(key)));
 float spread=.009+.12*u*u;
 float a=position.x+spread*sin(key)*.27;
 float r=3.5+4.1*u+spread*cos(key*3.);
 float y=3.4-2.93*u+6.*u*(1.-u)+spread*sin(key*2.);
 // Rebound off the pool instead of disappearing at contact.
 if(mod(key,4.)<1.){
   r=7.6+u*cos(key)*.64;
   a=position.x+.084*u*sin(key);
   y=.47+u*(1.-u)*(.62+.51*sin(key*7.));
 }
 vec3 p=vec3(cos(a)*r,y,sin(a)*r);
 opacity=(.24+.4*abs(cos(key+u*6.)))*smoothstep(.07,.62,u);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 gl_PointSize=clamp((16.+21.*abs(sin(key)))/gl_Position.w,1.,4.);}`,
      fragmentShader: `varying float opacity;void main(){gl_FragColor=vec4(.84,.94,1.,opacity*(1.-smoothstep(.2,.5,length(gl_PointCoord-.5))));}`,
    }),
  );
  spray.frustumCulled = false;
  pool.add(spray);
  return pool;
}
