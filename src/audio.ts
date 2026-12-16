// Each file contains edited field recordings in equal-length slots.
// Recording credits and licenses are in public/audio/credits.txt.
const slots = { hoof: 8, splash: 8, leaves: 3, bow: 1 };
type Voice = keyof typeof slots;
const random = Math.random;
function effects(ctx: AudioContext) {
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const bank = new Map<Voice, AudioBuffer>();
  const previous = new Map<Voice, number>();
  const playing = new Set<AudioBufferSourceNode>();
  let wake:
    | {
        source: AudioBufferSourceNode;
        gain: GainNode;
        filter: BiquadFilterNode;
      }
    | undefined;
  let nextWind = 0,
    active = false;
  for (const id of Object.keys(slots) as Voice[]) {
    void fetch("/audio/" + id + ".mp3")
      .then(async (response) => {
        if (!response.ok) throw new Error(response.statusText);
        bank.set(id, await ctx.decodeAudioData(await response.arrayBuffer()));
      })
      .catch((err) => console.warn("Unavailable sound", id, err));
  }
  function track(source: AudioBufferSourceNode) {
    playing.add(source);
    source.onended = () => playing.delete(source);
  }
  function play(
    id: Exclude<Voice, "bow">,
    level: number,
    pan: number,
    pitch: number,
  ) {
    const buffer = bank.get(id);
    if (!buffer) return;
    const count = slots[id],
      duration = buffer.duration / count;
    const last = previous.get(id);
    const index =
      last === undefined
        ? Math.floor(random() * count)
        : (last + 1 + Math.floor(random() * (count - 1))) % count;
    previous.set(id, index);
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = pitch * (0.977 + 0.046 * random());
    gain.gain.value = level * (0.87 + 0.13 * random());
    stereo.pan.value = pan;
    source.connect(gain).connect(stereo).connect(master);
    track(source);
    source.start(ctx.currentTime, index * duration, duration);
  }
  function water(speed: number, slam: number) {
    const now = ctx.currentTime,
      buffer = bank.get("bow");
    if (!buffer) return;
    if (speed <= 0.35) {
      if (wake) {
        wake.gain.gain.setTargetAtTime(0, now, 0.12);
        wake.source.stop(now + 0.85);
        wake = undefined;
      }
      return;
    }
    if (!wake) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        filter = ctx.createBiquadFilter();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      filter.Q.value = -4;
      source.connect(filter).connect(gain).connect(master);
      track(source);
      source.start(now, random() * buffer.duration);
      wake = { source, gain, filter };
    }
    const flow = Math.min(1, Math.sqrt((speed - 0.35) / 83));
    const level =
      (0.024 + 0.077 * flow + 0.035 * slam) * Math.min(1, (speed - 0.35) / 3);
    wake.gain.gain.setTargetAtTime(level, now, 0.09);
    wake.filter.frequency.setTargetAtTime(
      2500 + 10000 * flow + 2000 * slam,
      now,
      0.17,
    );
    wake.source.playbackRate.setTargetAtTime(0.92 + 0.16 * flow, now, 0.35);
  }
  function quiet() {
    if (!active) return;
    active = false;
    wake = undefined;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0, now, 0.009);
    for (const s of playing) s.stop(now + 0.05);
    playing.clear();
  }
  function tick(
    hoof: number,
    advance: number,
    stride: number,
    steps: number,
    depth: number,
    speed: number,
    slam: number,
  ) {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (!active) {
      active = true;
      nextWind = now + 7 + random() * 10;

      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(1, now, 0.018);
    }
    // Detect crossings in the unwrapped animation phase, including low FPS.
    const crossed = (end: number, delta: number, at: number) =>
      Math.floor(end - at) > Math.floor(end - delta - at);
    // Preserve the spacing of impacts within a recorded stride. Align its
    // first contact with the rear hoof, then let the recording decay.
    if (advance > 0 && crossed(hoof, advance, 0.532 - 0.125)) {
      play("hoof", 0.075, random() * 0.12 - 0.06, 0.92);
    }
    if (advance > 0 && crossed(hoof, advance, 0.916 - 0.125)) {
      play("hoof", 0.046, 0.09, 1.06);
    }
    if (steps > 0 && depth > 0) {
      for (const at of [0, 0.5])
        if (crossed(stride, steps, at))
          play(
            "splash",
            0.062 + 0.048 * depth,
            at ? -0.18 : 0.18,
            1.045 - 0.105 * depth,
          );
    }
    water(speed, slam);
    if (now >= nextWind) {
      if (speed < 4) {
        play("leaves", 0.026, random() - 0.5, 0.96 + 0.08 * random());
        nextWind = now + 15 + random() * 24;
      } else nextWind = now + 4 + random() * 4;
    }
  }
  return { tick, quiet };
}

let mix: ReturnType<typeof effects> | undefined;
export function outdoorAudio(
  ...args: Parameters<ReturnType<typeof effects>["tick"]>
) {
  mix?.tick(...args);
}
export function quietWorld() {
  mix?.quiet();
}

export function soundscape() {
  let ctx: AudioContext | undefined;
  let world: ReturnType<typeof effects> | undefined;
  let enabled = false;
  let suspendTimer = 0;
  let artwork = true;
  function sync() {
    if (!enabled || artwork) quietWorld();
    mix = enabled && !artwork ? world : undefined;
    window.clearTimeout(suspendTimer);
    if (ctx && (!enabled || artwork)) {
      // Let the fade finish before suspension so toggling back on never
      // resumes a half-played hoof impact or burst of spray.
      suspendTimer = window.setTimeout(() => void ctx?.suspend(), 65);
    } else if (ctx) void ctx.resume();
  }
  return {
    scene(live: boolean, index: number) {
      quietWorld();
      artwork = !live && index !== 3;
      sync();
    },
    toggle() {
      if (!ctx) {
        ctx = new AudioContext();
        world = effects(ctx);
      }
      enabled = !enabled;
      sync();
      return enabled;
    },
  };
}
