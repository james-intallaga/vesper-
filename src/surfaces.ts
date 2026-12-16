import { T, rng } from "./kit";

// A mipmapped tile keeps fine grain stable across rapid changes of distance.
// RGBA store flecks, brushed grain, weave and shallow scuff marks.
let tile: T.DataTexture | undefined;
function microtexture() {
  if (tile) return tile;
  const n = 512,
    bytes = new Uint8Array(n * n * 4),
    rand = rng(8291);
  const pick = (x: number, y: number) => 4 * ((y & 511) * n + (x & 511));
  for (let y = 0; y < n; y++) {
    let streak = rand();
    for (let x = 0; x < n; x++) {
      const i = pick(x, y);
      streak = streak * 0.88 + rand() * 0.12;
      bytes[i] = 255 * rand();
      bytes[i + 1] = Math.max(0, Math.min(255, 128 + 570 * (streak - 0.5)));
      const pattern = (x >> 2) + (y >> 2);
      const yarn = Math.cos((pattern % 2 ? x : y) * Math.PI * 0.5);
      bytes[i + 2] = 126 + 86 * yarn + 34 * (rand() - 0.5);
      bytes[i + 3] = 255;
    }
  }
  for (let i = 0; i < 365; i++) {
    const x = n * rand(),
      y = n * rand(),
      a = rand() * Math.PI,
      length = 3 + rand() ** 4 * 78;
    for (let j = 0; j < length; j++)
      bytes[pick(x + j * Math.cos(a), y + j * Math.sin(a)) + 3] =
        255 - 182 * Math.sin((Math.PI * j) / length) * rand();
  }
  tile = new T.DataTexture(bytes, n, n);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}
const treated = new WeakSet<T.Material>();
export function surfacePass(scene: T.Scene) {
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh) return;
    const mat = o.material;
    if (!(mat instanceof T.MeshStandardMaterial) || treated.has(mat)) return;
    treated.add(mat);
    const compile = mat.onBeforeCompile,
      key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + "-micro2";
    mat.onBeforeCompile = function (s, r) {
      compile.call(this, s, r);
      s.uniforms.microTile = { value: microtexture() };
      s.vertexShader =
        "varying vec3 microCoord;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
      #include <begin_vertex>
      microCoord=position;
      #ifdef USE_INSTANCING
        microCoord*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      #endif
    `,
        );
      s.fragmentShader =
        "varying vec3 microCoord;uniform sampler2D microTile;\n" +
        s.fragmentShader
          .replace(
            "#include <metalnessmap_fragment>",
            `
      #include <metalnessmap_fragment>
      vec2 finishUV=microCoord.xz+microCoord.y*vec2(.437,.791);
      vec4 grainSample=texture2D(microTile,finishUV*1.64);
      vec4 patina=texture2D(microTile,finishUV*.274);
      float brushing=mix(grainSample.r,grainSample.g,metalnessFactor)-.5;
      float weave=(grainSample.b-.5)*smoothstep(.53,.84,roughnessFactor)*(1.-metalnessFactor);
      float nick=1.-patina.a;
      float wear=smoothstep(.07,.25,roughnessFactor);
      diffuseColor.rgb*=1.+wear*(.17*brushing+.15*(patina.r-.5)+.26*weave-.41*nick);
      roughnessFactor=clamp(roughnessFactor+(.039+.119*wear)*brushing+.15*weave+.19*nick,.052,1.);
    `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
      #include <normal_fragment_maps>
      vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
      // Express the pixel footprint in mesh units in both the metre-scale
      // deck and the 1:44984 orbital scene, before taking the height gradient.
      tx*=length(dFdx(microCoord))/max(1.e-13,length(tx));
      ty*=length(dFdy(microCoord))/max(1.e-13,length(ty));
      float reliefHeight=wear*(.00036*brushing+.00091*weave-.00126*nick);
      vec3 bx=cross(ty,normal),by=cross(normal,tx);
      float det=dot(tx,bx);
      vec3 slope=(bx*dFdx(reliefHeight)+by*dFdy(reliefHeight))*sign(det)/max(abs(det),1.e-12);
      normal=normalize(normal-slope/(1.+length(slope)*4.));
    `,
          );
    };
  });
}
