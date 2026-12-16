import { outlooks } from "./outlooks";
import { districts } from "./districts";
import {
  wheelDiameter,
  habitatWidth,
  human,
  circumference,
} from "./dimensions";
import { soundscape } from "./audio";
import { rooms, stations, descriptions } from "./routes";
import "./style.css";
import type { create } from "./engine";
const $ = <E extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<E>(s)!;
const refs = Object.values(
  import.meta.glob("../Vesper-Meadows/*.png", {
    eager: true,
    import: "default",
  }),
) as string[];
const names = ["The Meadow", "The River", "Evening Arrival", "Earth Orbit"],
  areas = ["Habitat ring", "Riverbank", "Earthside", "Outer hull"];
const body = document.body,
  dialog = $<HTMLDialogElement>("dialog"),
  art = $<HTMLImageElement>("#art");
const all = [...names, ...rooms.map((a) => a[0])];
let current = 0,
  live = false,
  engine: ReturnType<typeof create> | undefined,
  timeout = 0;
const icon = (path: string) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="' +
  path +
  '"/></svg>';
$("#prev").innerHTML = icon("M20 12H4m7-7-7 7 7 7");
$("#next").innerHTML = icon("M4 12h16m-7-7 7 7-7 7");
$("#full").innerHTML = icon("M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6");
refs.forEach((url, i) => {
  const b = document.createElement("button");
  b.title = names[i];
  b.setAttribute("aria-label", names[i]);
  b.innerHTML = '<img alt="" src="' + url + '"><span>0' + (i + 1) + "</span>";
  b.onclick = () => show(i);
  $("#thumbs").append(b);
});
function show(i: number) {
  if (body.classList.contains("compare")) compare();
  current = live && i >= 4 ? i : (i + 4) % 4;
  sound?.scene(live, current);
  if (current < 4) {
    art.src = refs[current];
    art.alt = names[current];
    $("h1").textContent = names[current];
    $("#number").textContent = "0" + (current + 1) + " / 04";
    $("#district").textContent = areas[current];
    Array.from($("#thumbs").children).forEach((el, j) =>
      el.setAttribute("aria-current", String(current === j)),
    );
  }
  $("#places").textContent = all[current] + "  ▾";
  $("#places").title = "All destinations";
  if (live) {
    engine!.start(current);
    info();
  }
}
let nearby = -1;
const gate = $("#gate");
window.addEventListener("nearby", (e) => {
  nearby = (e as CustomEvent).detail;
  gate.hidden = nearby < 0;
  gate.textContent = nearby >= 4 ? "Enter " + all[nearby] + "  ↗" : "";
});
gate.onclick = () => {
  if (current >= 4) {
    const z = stations[current - 4].z;
    show(0);
    engine!.park(z);
    info();
  } else if (nearby >= 4) {
    show(nearby);
  }
};
window.addEventListener("cityenter", info);
function orbitUI() {
  const orbit = current === 3 && !engine?.travelling;
  const pilot = engine?.orbital;
  $("#manual").hidden = !(
    current === 11 ||
    (orbit && (!pilot || pilot.guided))
  );
  $("#manual").textContent =
    current === 11 ? "Launch shuttle" : pilot ? "Take control" : "Free flight";
  $("#tour").hidden = !orbit || !!pilot?.guided;
  $("#tour").textContent = pilot ? "Restart tour" : "Wheel tour";
  $("#spaceControls").hidden = !pilot;
  $("#flightRate").textContent = (pilot?.rate ?? 20) + "×";
}
function startPilot(tour: boolean, approach = false) {
  const fromHaven = current === 11;
  if (fromHaven) show(3);
  engine!.launchPilot(tour, fromHaven, approach);
  orbitUI();
  notice(
    tour
      ? "Wheel tour · V switches camera · Drag or steer to take control"
      : "Drag to aim · W / S thrust · A / D turn · E / Q rise and dive · B brake",
  );
}
function updateWings() {
  $("#ride").hidden =
    current >= 2 || engine?.mode !== "Walk" || !!engine.winged;
  $("#ride").textContent = engine?.riding ? "Dismount" : "Ride";
  $("#wings").textContent = engine?.deploying ? "Land" : "Wings";
  $("#wingControls").hidden = !engine?.deploying;
}
window.addEventListener("wingchange", updateWings);
$("#wings").onclick = () => {
  notice(
    engine?.toggleWings()
      ? "Wings · E to rise · Q to dive · Shift to sweep · G to land"
      : "Landing",
  );
  updateWings();
};
$("#angle").onclick = () => {
  engine?.cycleView();
  notice("Drag to orbit · V switches camera");
};
$("#manual").onclick = () => startPilot(false);
$("#tour").onclick = () => startPilot(true);
$("#viewShip").onclick = () => {
  engine?.cycleView();
  notice(
    ["Chase view", "Bow view", "Clear view", "Wide view"][
      engine?.orbital?.cameraMode ?? 0
    ] + " · V switches camera",
  );
};
$("#hold").onclick = () => {
  engine?.orbital?.stop();
  orbitUI();
};
$("#flightRate").onclick = () => {
  const p = engine?.orbital;
  if (p) p.rate = p.rate === 1 ? 20 : p.rate === 20 ? 60 : 1;
  orbitUI();
};
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-hold]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    engine?.keys.add(b.dataset.hold!);
  };
  b.onlostpointercapture = () => engine?.keys.delete(b.dataset.hold!);
}
window.addEventListener("tourchange", orbitUI);
function info() {
  orbitUI();
  if (current >= 4) {
    gate.hidden = false;
    gate.textContent = "Return to road";
  } else if (nearby === -1) gate.hidden = true;

  const mode = engine!.mode;
  $("#helm").hidden = mode !== "Yacht";
  $("#dive").hidden = current !== 1;
  $("#dive").textContent = mode === "Dive" ? "Back to yacht" : "Dive";
  $("#yacht").hidden = current !== 1 || mode === "Dive";
  $("#yacht").textContent =
    mode === "Yacht" ? "Return to shore" : "Board yacht";
  $("#soundings").hidden = mode !== "Yacht";
  $("#knots").hidden = mode !== "Yacht" && mode !== "Dive";
  $("#mode").hidden = mode === "Yacht" || mode === "Dive";
  $("#wings").hidden = current >= 2 || mode !== "Walk";
  $("#angle").hidden = current !== 2;
  updateWings();
  $("#transferControls").hidden = true;
  $("#throttle").hidden = current !== 0 || mode !== "Fly" || engine!.wide;
  $("#mode").removeAttribute("disabled");
  $("#city").style.display = current === 0 ? "flex" : "none";
  $("#places").textContent =
    (current === 0 && engine!.inCity ? "Destinations" : all[current]) + "  ▾";
  $("#rim").textContent =
    mode === "Fly" && !engine!.wide ? "Whole wheel" : "Rim view";
  $("#rim").style.display = current === 0 ? "flex" : "none";
  $("#cloak").style.display = current === 2 ? "flex" : "none";
  $("#cloak").textContent = "Cloak";
  $("#mode").textContent =
    mode === "Walk"
      ? "Fly"
      : mode === "Fly" && current === 0
        ? engine!.inCity
          ? "Land"
          : "Drive"
        : "Walk";
  if (current === 2 || current === 3)
    $("#mode").textContent = current === 2 ? "Launch · 2 min" : "Dock at rim";
  if (current > 3) $("#mode").textContent = engine!.action;
  if (current === 0 && mode === "Fly" && !engine!.wide) {
    notice("E / Q altitude · Space to accelerate · B to brake");
    return;
  }
  if (current === 3) {
    notice(
      matchMedia("(pointer: coarse)").matches
        ? "Drag to orbit · Pinch to zoom · Two fingers to pan"
        : "Drag to orbit · Right-drag to pan · Scroll to move · Shift-scroll for lens",
    );
    return;
  }
  if (current === 2) {
    notice(`Stillwater Cottage · K cinematic view · V changes view`);
    return;
  }
  if (mode === "Dive") {
    notice(
      "WASD swim · Drag to look · Q descend · E surface · Shift boost · U to yacht",
    );
    return;
  }
  if (mode === "Yacht") {
    notice(
      "W accelerate · Release to cruise · S slow / reverse · A / D steer · Space brake · V chase / helm / aerial · U dive · Y to shore",
    );
    return;
  }
  if (mode === "Drive") {
    notice(
      matchMedia("(pointer: coarse)").matches
        ? "Use the joystick to drive · Tap a nearby station to enter"
        : "W / S to drive · F enters a station · M opens destinations",
    );
    return;
  }
  if (current >= 4) {
    notice(descriptions[current] + " · " + engine!.action);
    return;
  }
  notice(
    mode +
      " · Drag to look · " +
      (matchMedia("(pointer: coarse)").matches
        ? "Move with joystick"
        : "WASD to move" +
          (mode === "Fly" ? " · E/Q altitude" : " · G for wings")) +
      (matchMedia("(pointer: coarse)").matches
        ? ""
        : " · M opens destinations"),
  );
}
function notice(text: string) {
  const h = $("#hint");
  h.textContent = text;
  h.style.display = "block";
  clearTimeout(timeout);
  timeout = window.setTimeout(() => (h.style.display = ""), 3900);
}
function exit() {
  if (body.classList.contains("compare")) compare();
  engine?.stop();
  live = false;
  sound?.scene(false, current);
  body.classList.remove("live", "clean");
  $("#hint").style.display = "";
  if (current > 3) show(0);
}
function popup(html: string) {
  engine?.stopRunning();
  engine?.keys.clear();
  $("article").innerHTML = html;
  dialog.classList.toggle("atlas", html.includes("itinerary"));
  dialog.showModal();
}
async function enter() {
  if (current === 2) return location.assign(location.pathname);
  try {
    await Promise.all([
      import("./workshop").then((m) => m.prepareModels()),
      current === 1 ? import("./reef").then((m) => m.warmReef()) : undefined,
    ]);
    engine ??= (await import("./engine")).create($("#world"), (text) => {
      const output = $("#speed");
      if (output.textContent !== text) output.textContent = text;
    });
    live = true;
    body.classList.add("live");
    show(current);
  } catch (e) {
    exit();
    console.error(e);
    popup(
      "<h2>3D unavailable</h2>Enable hardware acceleration and WebGL 2 to explore. The original artwork is still available.",
    );
  }
}
$("#enter").onclick = enter;
$("#back").onclick = exit;
$("#brand").onclick = () => {
  exit();
  show(0);
};
$("#prev").onclick = () => show(current - 1);
$("#next").onclick = () => show(current + 1);
window.addEventListener("docked", () => {
  setTimeout(() => {
    if (live && (current === 2 || current === 3)) {
      show(11);
      notice("Outer rim · Passenger transfer to Haven complete");
    }
  }, 0);
});
function visit(id: number, alt = 0) {
  engine!.visitCity(id, alt);
  info();
  notice(
    districts[id].name +
      " · " +
      (alt
        ? alt.toLocaleString("en-US") + " m · A / D steer · E / Q altitude"
        : "WASD to walk · F to run · Tab for cinema"),
  );
}
$("#city").onclick = () => {
  popup(
    '<div class="kicker">64 × 56 KM &nbsp; / &nbsp; INNER HABITAT</div><h2>City districts</h2>' +
      districts
        .map(
          (d, i) =>
            `<div class="district"><strong>${d.name}</strong><small>${d.detail}</small><div><button data-id="${i}">Street</button><button data-id="${i}" data-alt="850">Skyline</button><button data-id="${i}" data-alt="10000">10 km up</button></div></div>`,
        )
        .join(""),
  );
  document.querySelectorAll<HTMLButtonElement>("article [data-id]").forEach(
    (b) =>
      (b.onclick = () => {
        dialog.close();
        visit(Number(b.dataset.id), Number(b.dataset.alt || 0));
      }),
  );
};
$("#rim").onclick = () => {
  engine?.panorama(engine.mode === "Fly" && !engine.wide);
  info();
  notice(
    engine?.wide
      ? `Ø ${wheelDiameter / 1000} km · ${habitatWidth / 1000} km wide · Drag to orbit`
      : `Inner rim · ${human.carLength} m car · W to fly · E / Q altitude`,
  );
};
$("#cloak").onclick = () => {
  const day = engine!.cloak();
  $("#cloak").textContent = day ? "Reveal" : "Cloak";
  notice(day ? "Daylight · Vesper is cloaked" : "Sunset · Shuttle ready");
};
$("#mode").onclick = () => {
  if (current === 2 || current === 3) {
    if (engine!.travelling) {
      const rate = engine!.changeRate();
      $("#mode").textContent = rate === 1 ? "Speed up 60×" : "Real time";
      return;
    }
    engine!.travel();
    orbitUI();
    $("#transferControls").hidden = current !== 2;
    $("#mode").textContent = "Speed up 60×";
    $("#cloak").style.display = "none";
    notice(
      current === 2
        ? "Auto ascent · E climb · Q descend · Space boost · B brake"
        : "Automatic docking",
    );
  } else if (current > 3) {
    notice(engine!.toggle());
    $("#mode").textContent = engine!.action;
  } else {
    engine?.cycle();
    info();
  }
};
$("#reset").onclick = () => {
  if (body.classList.contains("compare")) {
    compare();
    return;
  }
  engine?.reset();
  info();
};
$("#full").onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (body.requestFullscreen) await body.requestFullscreen();
  else body.classList.toggle("clean");
};
$("#close").onclick = () => dialog.close();
function goOrchard(fly = false) {
  if (current !== 0) show(0);
  engine!.visitOrchard(fly);
  info();
  notice(
    fly
      ? "Apple Orchard · W to approach · Land beside the trees"
      : "Apple Orchard · Walk up to a low apple and press P",
  );
}
function goFarm() {
  if (current !== 0) show(0);
  engine!.visitOrchard(false, true);
  info();
  notice("River Pasture · J to ride · G to fly");
}
function ride() {
  if (!engine || current >= 2 || engine.mode !== "Walk") return;
  if (!engine.canRide) {
    notice("Reach shallow water or land to ride");
    return;
  }
  const mounted = engine.toggleHorse();
  info();
  notice(
    mounted
      ? "WASD to ride · Shift to gallop · J to dismount"
      : "On foot · J to ride",
  );
}
window.addEventListener("deepwater", () => {
  info();
  notice("Swimming · Return to the shallows and press J to ride");
});
$("#ride").onclick = ride;
function harbour() {
  if (current !== 1) show(1);
  engine?.yacht(true);
  info();
}
function yacht() {
  if (current !== 1) show(1);
  engine?.yacht();
  info();
  if (engine?.mode === "Walk")
    notice("Ashore · J to ride · Shift to gallop · Y to return to the yacht");
}
$("#yacht").onclick = yacht;
function dive() {
  engine?.dive();
  info();
}
function arches() {
  if (current !== 1) show(1);
  engine?.yacht("arch");
  info();
}
$("#dive").onclick = dive;
function sailingView() {
  const view = engine?.helm();
  if (view)
    notice(
      view === "Aerial"
        ? "Aerial · Drag to orbit and tilt · Scroll to zoom · V for chase"
        : view === "Helm"
          ? "Helm · V for aerial"
          : "Chase · V for helm",
    );
}
$("#helm").onclick = sailingView;
function pickApple() {
  const msg = engine?.pickApple();
  if (msg) notice(msg);
}
$("#pick").onclick = pickApple;
function scenic(i: number) {
  const site = outlooks[i];
  if (current !== site.scene || engine!.mode !== "Walk") show(site.scene);
  engine!.outlook(site);
  info();
  notice(site.name + " · K cinematic view · G to fly");
}
$("#places").onclick = () => {
  dialog.scrollTop = 0;
  popup(
    '<div class="kicker">VESPER &nbsp; / &nbsp; ' +
      (all.length + 7 + outlooks.length + districts.length) +
      ' locations</div><h2>Destinations</h2><details class="routes"><summary>Travel routes &amp; city shortcuts</summary><p><b>Earth</b> · Valley Campfire → Wheel tour → Rim Terminal → Haven</p><p><b>Meadow</b> · Ride east from Amberwood to the orchard (63 m), then to the pasture (210 m). Fly east to Solstice Square (2.7 km).</p><p><b>River</b> · Choose Larch Pass and follow the brass markers uphill to Mount Aurelia on foot or horseback. From Silverveil Falls, board with Y facing east. Fern Creek and Lark Creek skirt Willow Forks and join the Aster. Turn north for Stone Gates and Harbour Lake.</p><p>Use Destinations to switch between the meadow and river regions.</p><nav>' +
      districts
        .map((d, i) => `<button data-district="${i}">${d.name}</button>`)
        .join("") +
      '</nav></details><p class="route-note">Scenic stops · K plays a camera move · Tab hides controls</p><div class="itinerary">' +
      outlooks
        .map(
          (s) =>
            `<button data-site="${s.id}"><img alt="" src="/scenes/${s.id}.jpg"><span><strong>${s.name}</strong><small>${s.detail}</small></span></button>`,
        )
        .join("") +
      '<button data-camp><img alt="" src="/scenes/camp.jpg"><span><strong>Valley Campfire</strong><small>Earth · Return to the opening scene</small></span></button></div><p class="route-note">Meadow &amp; orchard · Aster River to Harbour Lake</p><div class="itinerary">' +
      '<button><img alt="" src="/scenes/orchard.jpg"><span><strong>Apple Orchard</strong><small>Gather ripe fruit · P to pick</small></span></button><button><img alt="" src="/scenes/approach.jpg"><span><strong>Fly to orchard</strong><small>Approach from the meadow · Land</small></span></button>' +
      '<button><img alt="" src="/scenes/pasture.jpg"><span><strong>River Pasture</strong><small>Cattle, sheep and cornfields</small></span></button>' +
      '<button><img alt="" src="/scenes/yacht.jpg"><span><strong>River Yacht</strong><small>Take the helm · Aster River</small></span></button>' +
      '<button><img alt="" src="/scenes/harbour.jpg"><span><strong>Harbour Lake</strong><small>Explore the wooded inlets</small></span></button>' +
      '<button><img alt="" src="/scenes/arch.jpg"><span><strong>Stone Gates</strong><small>Sail through the arches</small></span></button>' +
      '<button><img alt="" src="/scenes/reef.jpg"><span><strong>Underwater</strong><small>Swim beneath the harbour</small></span></button>' +
      all
        .map(
          (name, i) =>
            '<button data-index="' +
            i +
            '" aria-current="' +
            (current === i) +
            '"><img alt="" src="/scenes/' +
            i +
            '.jpg"><span><strong>' +
            name +
            "</strong><small>" +
            descriptions[i] +
            "</small></span></button>",
        )
        .filter((_, i) => i !== 2)
        .join("") +
      "</div>",
  );
  document
    .querySelectorAll<HTMLButtonElement>("[data-district]")
    .forEach((b) => {
      b.onclick = () => {
        dialog.close();
        if (current !== 0) show(0);
        visit(Number(b.dataset.district));
      };
    });
  document.querySelectorAll<HTMLButtonElement>(".itinerary button").forEach(
    (b, i) =>
      (b.onclick = () => {
        dialog.close();
        if (i < outlooks.length) return scenic(i);

        if (b.hasAttribute("data-camp"))
          return location.assign(location.pathname);
        const choice = i - outlooks.length - 1;
        if (choice < 2) goOrchard(choice === 1);
        else if (choice === 2) goFarm();
        else if (choice === 3) {
          if (current === 1) engine?.reset();
          yacht();
        } else if (choice === 4) harbour();
        else if (choice === 5) arches();
        else if (choice === 6) {
          arches();
          dive();
        } else show(Number(b.dataset.index));
      }),
  );
};
$("#help").onclick = () => {
  popup(
    `<h2>Explore Vesper</h2><p>Wheel diameter ${wheelDiameter / 1000} km · Inner width ${habitatWidth / 1000} km · Habitat circuit ${(circumference / 1000).toFixed(1)} km</p><p>Flying car ${human.carLength} × ${human.carWidth} × ${human.carHeight} m · Road ${human.roadWidth} m wide · Walking eye level ${human.eyes} m</p><p>Labs ${2 * human.roomRadius} m across · Home roof ${human.houseWidth} × ${human.houseDepth} m · Meadow grass ${human.grassMin * 100}–${Math.round(human.grassMax * 100)} cm</p>` +
      "<p>Press M for destinations. At a scenic stop, K starts or stops a 12-second camera move. Tab hides the interface. Browse the original artwork with ← and →. Enter 3D to explore the procedural reconstruction.</p><p>On The River, press U to dive anywhere or return to your anchored yacht. Swim with WASD and drag to look. Q descends, E surfaces, and Shift swims faster. Gold arches mark rock passages on the chart. Press Y to go ashore near your yacht. Press J on land or in shallow water to ride or dismount. Wade or ride into a ford. In deep water you automatically dismount and swim. Move toward the bank to stand again. Press Y again to return to the anchored yacht. Hold W to accelerate and release to hold speed. Hold S to slow down, stop and then reverse. A and D steer or pivot at rest. Space brakes. Press V or tap View to cycle through chase, helm and aerial cameras. Drag to orbit and tilt, and scroll to zoom. Follow the dotted route on the chart into Harbour Lake. Walk in third person. Hold N while standing still to meditate. In the meadow or city press G to deploy wings or land. Press F to switch between walking and running. From a standstill F starts a forward run. WASD takes over steering. Hold Shift for a temporary sprint. Space or E climbs, Q or Control descends and Shift sweeps the wings for speed. Press V at Evening Arrival to change cameras. In Earth Orbit, drag to rotate and scroll or pinch to zoom. Right-drag to pan. Shift-scroll adjusts the lens independently of camera distance. Drag to look around. Use WASD to move. Fly with E to climb, Q to descend, Space to accelerate and B to brake. A/D steer. City opens three downtowns at street level, skyline height and 10 km. Land returns to a nearby street. Cruise at 100, 1,000 or 6,000 km/h. The wings sweep between 900 and 1,800 km/h. The wheel centre is 480 km above Earth. The outer rim terminal is 405 km up. Begin journey flies from the campfire to the wheel. The central engines are for maintenance only.</p><p>In Earth Orbit press T for the wheel tour or W to fly. Press V for bow, clear, wide or chase views. Drag to aim, use W/S for thrust, A/D to turn and E/Q to move across the wheel axis. Hold Shift for precision, Space to boost and B to brake. Change the flight rate with the × button. Dock at rim guides you back to the passenger terminal. Passengers transfer to Haven. Toggle through 60× to return to real time. During transfer, B holds position, E resumes the climb, Q descends along the route and Space boosts to 10,000 km/h. Manual changes affect arrival time. Speed up 60× advances simulation time. In Drive, W and S follow the road. M opens destinations. Choose Apple Orchard or Fly to orchard. Press P beside a low apple to pick it. J mounts your horse or dismounts. WASD rides and Shift gallops. Press F near a station to enter, or F inside to return to your car.</p><p>Tab or H hides and restores the interface. R resets the view. Escape returns to the artwork.</p><button>Hide controls</button>" +
      (live && current < 4
        ? '<button id="compare">Compare artwork with 3D · C</button>'
        : ""),
  );
  if ($("#compare"))
    $("#compare").onclick = () => {
      dialog.close();
      compare();
    };
  $("article button").onclick = () => {
    dialog.close();
    body.classList.add("clean");
    $("#hint").style.display = "";
  };
};
function selectCruise(slow: boolean, maximum = false) {
  engine!.setCruise(slow, maximum);
  info();
  notice("A / D steer · E / Q altitude · B to brake");
}
for (const control of document.querySelectorAll<HTMLButtonElement>(
  "[data-pilot]",
)) {
  control.onclick = () => engine?.pilotControl(control.dataset.pilot!);
}
$("#slow").onclick = () => selectCruise(true);
$("#maximum").onclick = () => selectCruise(false, true);
$("#fast").onclick = () => selectCruise(false);
$("#brake").onclick = () => engine?.brake();
window.onkeydown = (e) => {
  if (document.querySelector("#camp")) {
    if (e.code === "Escape")
      $(document.querySelector("#camp.playing") ? "#skip" : "#gallery").click();
    if (e.code === "Enter" && e.target === body) $("#begin").click();
    return;
  }
  if (live && !dialog.open && !e.repeat && e.code === "KeyM") {
    $("#places").click();
    return;
  }
  if (dialog.open) return;
  if (live && current < 3 && e.code === "KeyK" && !e.repeat) {
    if (engine?.scenicCamera() === undefined)
      notice("M · Choose a scenic stop, then press K to play");
    return;
  }
  if (live && current === 1 && e.code === "KeyV" && !e.repeat) {
    sailingView();
    return;
  }
  if (live && current === 1 && e.code === "KeyU" && !e.repeat) {
    dive();
    return;
  }
  if (live && current === 1 && e.code === "KeyY" && !e.repeat) {
    yacht();
    return;
  }
  if (live && current < 2 && e.code === "KeyJ" && !e.repeat) {
    ride();
    return;
  }
  if (live && current === 0 && e.code === "KeyP" && !e.repeat) {
    pickApple();
    return;
  }
  if (
    live &&
    e.code === "Tab" &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !body.classList.contains("compare")
  ) {
    e.preventDefault();
    if (!e.repeat) body.classList.toggle("clean");
    return;
  }
  if (live && current === 2 && e.code === "KeyV" && !e.repeat) {
    $("#angle").click();
    return;
  }
  if (
    live &&
    current === 3 &&
    !engine!.travelling &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  ) {
    if (e.code === "KeyV" && !e.repeat) {
      if (!engine!.orbital) startPilot(false);
      $("#viewShip").click();
      return;
    }
    if (e.code === "KeyT" && !e.repeat) {
      startPilot(true);
      return;
    }
    if (
      [
        "KeyW",
        "KeyS",
        "KeyE",
        "KeyQ",
        "KeyA",
        "KeyD",
        "Space",
        "KeyB",
      ].includes(e.code)
    ) {
      e.preventDefault();
      if (!engine!.orbital && e.code !== "KeyB") startPilot(false);
      engine!.keys.add(e.code);
      return;
    }
  }
  if (live && current < 2 && engine?.mode === "Walk" && e.code === "KeyG") {
    if (!e.repeat) $("#wings").click();
    return;
  }
  if (
    live &&
    current < 2 &&
    engine?.winged &&
    ["Space", "KeyE", "KeyQ", "KeyB"].includes(e.code)
  ) {
    e.preventDefault();
    engine.keys.add(e.code);
    return;
  }
  if (live && e.code === "KeyF" && !e.altKey && !e.metaKey && !e.ctrlKey) {
    if (e.repeat) return;
    if (!gate.hidden) gate.click();
    else if (current < 2 && engine?.mode === "Walk" && !engine.winged) {
      notice(engine.toggleRun() ? "Running · F to walk" : "Walking · F to run");
    }
    return;
  }
  if (e.code === "KeyC") {
    compare();
    return;
  }
  if (body.classList.contains("compare")) {
    if (e.code === "Escape") compare();
    return;
  }
  if (
    live &&
    (current === 0 || current === 2) &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey
  ) {
    if (["KeyB", "KeyE", "KeyQ", "Space"].includes(e.code)) {
      e.preventDefault();
      if (e.repeat) return;
      if (
        current === 2 &&
        !engine!.travelling &&
        (e.code === "KeyE" || e.code === "Space")
      )
        $("#mode").click();
      const entering =
        current === 0 && (engine!.mode !== "Fly" || engine!.wide);
      engine!.pilotControl(e.code);
      if (entering && e.code !== "KeyB") info();
      engine!.keys.add(e.code);
      return;
    }
    if (e.code === "KeyS" && current === 0) engine?.brake();
  }
  if (e.code === "Escape") {
    if (body.classList.contains("clean")) body.classList.remove("clean");
    else exit();
  }
  if (e.code === "KeyH") {
    body.classList.toggle("clean");
    $("#hint").style.display = "";
  }
  if (e.code === "KeyR" && live) $("#reset").click();
  const count = live ? all.length : 4;
  if (e.code === "ArrowLeft")
    show(live && current === 3 ? 1 : (current + count - 1) % count);
  if (e.code === "ArrowRight")
    show(live && current === 1 ? 3 : (current + 1) % count);
  if (live) engine?.keys.add(e.code);
};
window.onkeyup = (e) => engine?.keys.delete(e.code);
$("main").ondblclick = () => body.classList.toggle("clean");
art.onclick = () => body.classList.remove("clean");
const stick = $("#stick");
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId);
};
stick.onpointermove = (e) => {
  if (engine && stick.hasPointerCapture(e.pointerId)) {
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - 47,
      z = e.clientY - r.top - 47,
      d = Math.max(38, Math.hypot(x, z));
    engine.stick.x = x / d;
    engine.stick.z = z / d;
    $("#stick i").style.transform =
      "translate(" + (x / d) * 32 + "px," + (z / d) * 32 + "px)";
  }
};
stick.onlostpointercapture = () => {
  if (engine) {
    engine.stick.x = engine.stick.z = 0;
    $("#stick i").style.transform = "";
  }
};
let sound: ReturnType<typeof soundscape> | undefined;
$("#audio").onclick = () => {
  if (!sound) {
    sound = soundscape();
    sound.scene(live, current);
  }
  const enabled = sound.toggle();
  $("#sound").textContent = enabled ? "Sound on" : "Sound off";
  $("#audio").setAttribute("aria-pressed", String(enabled));
};
show(0);
const destination = new URLSearchParams(location.search).get("explore");
if (
  destination === null &&
  !new URLSearchParams(location.search).has("artwork")
) {
  const intro = document.createElement("section");
  intro.id = "camp";
  intro.innerHTML = `<canvas aria-label="A lone traveller seated at a campfire in a rocky valley at dusk"></canvas>
    <div class="campMenu"><div class="campTitle">VESPER</div>
    <div class="divider"><span>✦</span></div>
    <button id="begin">Begin journey</button><button id="gallery">Artwork</button></div>`;
  body.append(intro);
  const canvas = intro.querySelector("canvas")!;
  const skip = document.createElement("button");
  skip.id = "skip";
  skip.textContent = "Skip intro";
  intro.append(skip);
  const begin = $<HTMLButtonElement>("#begin");
  begin.disabled = true;
  let stop: (() => void) | undefined;
  const close = () => {
    stop?.();
    intro.remove();
  };
  $("#gallery").onclick = () => {
    if (!intro.classList.contains("playing")) close();
  };
  const arrive = async () => {
    if (intro.classList.contains("arriving")) return;
    intro.classList.add("arriving");
    await new Promise((r) => setTimeout(r, 470));
    stop?.();
    show(3);
    await enter();
    if (live) startPilot(true, true);
    intro.remove();
  };
  skip.onclick = arrive;
  void import("./camp")
    .then((m) => m.camp(canvas))
    .then((camp) => {
      if (!camp) return;
      if (!intro.isConnected) return camp.stop();
      stop = camp.stop;
      intro.classList.add("ready");
      begin.disabled = false;
      begin.onclick = () => {
        begin.disabled = true;
        intro.classList.add("playing");
        skip.focus({ preventScroll: true });
        void import("./engine");
        camp.play(arrive);
      };
    })
    .catch((error) => {
      console.error(error);
      close();
    });
}
if (destination !== null) {
  const n = Number(destination);
  if (Number.isInteger(n) && n >= 0 && n < 4) show(n);
  void enter().then(() => {
    if (live && Number.isInteger(n) && n >= 4 && n < all.length) show(n);
    const params = new URLSearchParams(location.search);
    if (
      live &&
      n === 3 &&
      ["tour", "free"].includes(params.get("flight") ?? "")
    )
      startPilot(params.get("flight") === "tour");
    if (engine?.orbital && params.get("view") === "bow") engine.cycleView();
    if (engine?.orbital && params.get("view") === "wide")
      engine.orbital.cameraMode = 3;
    if (engine && current === 1 && (params.has("arch") || params.has("dive"))) {
      arches();
      if (params.has("dive")) dive();
    } else if (engine && current === 1 && params.has("harbour")) harbour();
    else if (engine && current === 1 && params.get("yacht") === "downstream") {
      engine.yacht("downstream");
      info();
    } else if (engine && current === 1 && params.has("yacht")) yacht();
    if (engine?.mode === "Yacht" && params.get("view") === "aerial")
      engine.helm("Aerial");
    if (engine && current === 0 && params.has("ride")) {
      goOrchard();
      ride();
    }
    if (engine && current === 0 && params.has("orchard"))
      goOrchard(params.get("orchard") === "fly");
    if (engine && current === 0 && params.has("farm")) goFarm();
    const site = outlooks.findIndex((s) => s.id === params.get("site"));
    if (site >= 0) scenic(site);
    const id = Number(params.get("city"));
    if (engine && current === 0 && params.has("city") && districts[id])
      visit(id, Math.max(0, Math.min(15000, Number(params.get("alt")) || 0)));
    if (current === 0 && new URLSearchParams(location.search).has("rim")) {
      $("#rim").click();
      if (new URLSearchParams(location.search).get("rim") === "wide")
        $("#rim").click();
    }
  });
}
Object.assign(window, {
  vesper: {
    show,
    enter,
    exit,
    get engine() {
      return engine;
    },
  },
});
const slider = $<HTMLInputElement>("#split");
slider.oninput = () => body.style.setProperty("--percent", slider.value + "%");
function compare() {
  if (!live || current > 3) return;
  if (body.classList.toggle("compare")) {
    body.classList.remove("clean");
    slider.value = "50";
    body.style.setProperty("--percent", "50%");
    engine!.reset();
    engine!.freeze();
    $("#reset").textContent = "End comparison";
    notice("Original artwork on the left · Live render on the right");
  } else {
    $("#reset").textContent = "Reset view";
    engine?.resume();
  }
}
