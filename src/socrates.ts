import { climate } from "./climate";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { T, group, cyl, mesh, lit } from "./kit";

// Scan The World, Musée Saint-Raymond Ra 351. See public/licenses/socrates.txt.
export function monument(rim: T.Group, stone: T.Material, gilt: T.Material) {
  const base = group(rim, 0, 7.78, 0);
  const bronze = lit(0x51675b, 0.45, 0.53);
  bronze.emissive.setHex(0x101815);
  // Local monument lighting avoids a scene-wide light pass.
  bronze.onBeforeCompile = (s) => {
    s.uniforms.courtDay = climate.daylight;
    s.fragmentShader =
      "uniform float courtDay;\n" +
      s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      vec3 normalWorld=inverseTransformDirection(normal,viewMatrix);
      float key=max(0.,dot(normalWorld, normalize(vec3(.83,-.48,.54))));
      float edge=max(0.,dot(normalWorld, normalize(vec3(-.36,.67,-.71))));
      totalEmissiveRadiance+=(1.-courtDay)*(vec3(.29,.177,.083)*key+vec3(.066,.095,.115)*edge);`,
      );
  };
  cyl(base, stone, 0, 0.22, 0, 1.38, 0.4, 0.62);
  cyl(base, gilt, 0, 0.54, 0, 1.45, 1.45, 0.09);
  cyl(base, stone, 0, 1.14, 0, 1.36, 1.36, 1.14);
  cyl(base, gilt, 0, 1.73, 0, 1.46, 1.46, 0.1);
  // Seat the scan's oval footprint in a continuous moulded capital.
  cyl(base, stone, 0, 1.88, 0, 1.51, 1.36, 0.22);
  cyl(base, gilt, 0, 1.99, 0, 1.52, 1.52, 0.06);
  cyl(base, stone, 0, 2.055, 0, 1.44, 1.52, 0.08);
  cyl(base, bronze, 0, 2.145, 0, 1.36, 1.43, 0.13);
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 640;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#162b28";
  ctx.fillRect(0, 0, 2048, 640);
  ctx.fillStyle = ctx.strokeStyle = "#ffdf99";
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, 2012, 604);
  ctx.textAlign = "center";
  ctx.font = "bold 123px serif";
  ctx.fillText("Σ Ω Κ Ρ Α Τ Η Σ", 1024, 207);
  ctx.fillRect(666, 258, 716, 6);
  ctx.font = "bold 196px serif";
  ctx.fillText("ΓΝΩΘΙ ΣΑΥΤΟΝ", 1024, 500);
  const inscription = new T.CanvasTexture(c);
  inscription.colorSpace = T.SRGBColorSpace;
  inscription.anisotropy = 8;
  const plaque = new T.MeshBasicMaterial({ map: inscription });
  for (let i = 0; i < 2; i++) {
    const arc = new T.CylinderGeometry(
      1.385,
      1.385,
      0.99,
      72,
      1,
      true,
      -1.16,
      2.32,
    );
    mesh(base, arc, plaque, 0, 1.13, 0).rotation.y = Math.PI * (0.5 + i);
  }
  let disposed = false;
  new GLTFLoader().load("/solstice/socrates.glb", ({ scene }) => {
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        if (disposed) o.geometry.dispose();
        else o.material = bronze;
      }
    });
    if (disposed) return;
    const portrait = group(base, 0.15, 1.8, 0);
    portrait.rotation.y = Math.PI / 2;
    portrait.scale.setScalar(1.94);
    portrait.add(scene);
  });
  return () => {
    disposed = true;
    inscription.dispose();
  };
}
