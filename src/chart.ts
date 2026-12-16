import { bridlePath } from "./aurelia";
import { forkZ } from "./valley";
import { gates } from "./gates";
import { T } from "./kit";
import { route } from "./harbour";
import { channelEdge } from "./river";
let tile: HTMLCanvasElement | undefined,
  x0 = 0,
  z0 = 0;
export function chart(p: T.Vector3, yaw: number) {
  const canvas = document.querySelector<HTMLCanvasElement>("#soundings");
  if (!canvas || canvas.hidden) return;
  const scale = 1 / 8;
  if (!tile || Math.abs(p.x - x0) > 720 || Math.abs(p.z - z0) > 720) {
    x0 = p.x;
    z0 = p.z;
    tile = document.createElement("canvas");
    tile.width = tile.height = 576;
    const g = tile.getContext("2d")!,
      pixels = g.createImageData(576, 576);
    for (let j = 0, k = 0; j < 576; j++)
      for (let i = 0; i < 576; i++) {
        const x = x0 + (i - 288) / scale,
          z = z0 + (j - 288) / scale;
        const d = channelEdge(x, z);
        const col =
          d > 9 ? 0x4c6764 : d > 0 ? 0xb2b89a : d > -44 ? 0x255460 : 0x0d3041;
        pixels.data[k++] = col >> 16;
        pixels.data[k++] = (col >> 8) & 255;
        pixels.data[k++] = col & 255;
        pixels.data[k++] = 255;
      }
    g.putImageData(pixels, 0, 0);
    g.beginPath();
    g.strokeStyle = "#9be6f6";
    g.lineWidth = 3;
    g.setLineDash([7, 7]);
    for (const [x, z] of [[42, 0], ...route])
      g.lineTo(288 + (x - x0) * scale, 288 + (z - z0) * scale);
    g.stroke();
    g.strokeStyle = "#acede2";
    g.lineWidth = 1.6;
    g.setLineDash([3, 3]);
    for (const side of [-1, 1]) {
      g.beginPath();
      for (let x = -990; x < 180; x += 3)
        g.lineTo(288 + (x - x0) * scale, 288 + (forkZ(x, side) - z0) * scale);
      g.stroke();
    }
    g.setLineDash([]);
    g.fillStyle = "#ffce77";
    g.beginPath();
    g.arc(
      288 + (-1035 - x0) * scale,
      288 + (2040 - z0) * scale,
      4,
      0,
      Math.PI * 2,
    );
    g.fill();
    g.font = "15px system-ui";
    g.fillText(
      "Silverveil",
      288 + (-1050 - x0) * scale - 68,
      288 + (2040 - z0) * scale - 10,
    );
    g.strokeStyle = "#ffce77";
    g.lineWidth = 1.7;
    g.beginPath();
    for (const p of bridlePath)
      g.lineTo(288 + (p.x - x0) * scale, 288 + (p.z - z0) * scale);
    g.stroke();
    g.lineWidth = 4;
    for (const { x, z, r } of gates) {
      g.beginPath();
      g.arc(
        288 + (x - x0) * scale,
        288 + (z - z0) * scale,
        Math.max(10, r * scale),
        Math.PI,
        2 * Math.PI,
      );
      g.stroke();
    }
  }
  const c = canvas.getContext("2d")!;
  c.drawImage(tile, -96 + (x0 - p.x) * scale, -96 + (z0 - p.z) * scale);
  c.save();
  c.translate(192, 192);
  c.rotate(-yaw);
  c.beginPath();
  c.moveTo(0, -24);
  c.lineTo(14, 15);
  c.lineTo(0, 9);
  c.lineTo(-14, 15);
  c.closePath();
  c.fillStyle = "#ffce77";
  c.fill();
  c.restore();
}
