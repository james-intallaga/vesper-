# Vesper

Explore a rotating world **1,000 km across** in your browser. Start beside a campfire on Earth, fly to the wheel and pick a spot on its inner rim. From the streets of Meridian you can look up and see the rest of the habitat curving overhead.

![The wheel above Earth on approach](docs/images/wheel.jpg)

## Take the scenic route

Choose **Begin journey** for the flight from the valley. Once inside, press **M** to open **Destinations**. You can jump straight to any of these stops. At scenic viewpoints, **K** starts a 12-second camera move and **Tab** hides the controls.

| Valley Campfire · Earth | Solstice Square · Meridian |
| --- | --- |
| ![A fire burning in the rocky valley at dusk](docs/images/camp.jpg) | ![Aerial view of the guild houses and spire](public/scenes/solstice.jpg) |
| Watch the crescent moon above the ridge, board the craft and follow the approach to the wheel. | Walk beneath the guild houses inspired by Brussels’ Grand-Place. Find the Socrates fountain, pass the café terraces and look back at the spire from a side street. |
| **The Meadow · Amberwood** | **Apple Orchard** |
| ![Riding across the meadow on a white horse](docs/images/ride.jpg) | ![The explorer beside apple baskets in the orchard](docs/images/orchard.jpg) |
| Gallop through the grass, then slow down for the maple woods west of the orchard. Visit River Pasture for sheep and cattle. | Walk between the rows, get close to a low branch and press **P** to pick an apple. |
| **Stone Gates · Aster River** | **Underwater · Harbour Lake** |
| ![A yacht leaving a wake between red rock arches](docs/images/arch.jpg) | ![Swimming among manatees and a whale above a coral reef](docs/images/reef.jpg) |
| Follow the gold arches on the chart. Steer through the rock openings and switch between the helm, chase and aerial cameras as you turn. | Leave the yacht at anchor and dive. Follow the coral shelf to swim with manatees and watch a blue whale pass overhead. |
| **Silverveil Falls** | **Larch Pass · Mount Aurelia** |
| ![Standing at the foot of Silverveil Falls](docs/images/falls.jpg) | ![Snowy peaks rising above the falls at sunrise](public/scenes/aurelia.jpg) |
| Stand in the spray at the foot of the falls. Nearby, Willow Forks divides Fern Creek and Lark Creek around a rideable island. | Ride the 5.22 km trail from the pass to the 669 m lookout. The ridgeline uses elevation data from the Matterhorn and the surrounding Pennine Alps. |

For a change of scale, explore **Orchid Park** and **Westhaven** by air, then choose **Earth Orbit** and press **T** for the wheel tour.

## Run locally

Use Node.js 22.12 or newer, npm and a desktop browser with WebGL 2 enabled.

```sh
git clone https://github.com/james-intallaga/vesper-.git
cd vesper-
npm ci
npm run dev
```

Open the local URL printed by Vite. The game assets are included. The original blonde protagonist, her animated hair, riding outfit and the city’s residents are included. This edition uses folding solar wings and environmental sound effects. The film score and production archives are excluded.

## Controls

| Activity | Keys |
| --- | --- |
| Explore | **W A S D** move · **Drag** look around · **F** run · **G** wings |
| Ride | **J** mount or dismount · **Shift** gallop |
| Sail | **Y** board or go ashore · **W / S** throttle or reverse · **A / D** steer · **Space** brake · **V** camera |
| Dive | **U** dive or return to the yacht · **Q / E** descend or rise · **Shift** swim faster |
| Frame a shot | **M** destinations · **K** scenic camera · **Tab** hide or show controls |

## Build and test

Run `npm test` to type-check and build the site into `dist/`. Serve that directory at the site root with `npm run preview`.

For a browser smoke test, run `npx playwright install chromium` and then `npm run test:scenes` after the build. The test visits 12 views and checks for loading and runtime errors.

## Inside the wheel

- [Habitat dimensions and spin](src/dimensions.ts) define the scale and artificial gravity.
- [Scenic stops](src/outlooks.ts) specify positions and camera angles in the local terrain frame.
- [Climate](src/climate.ts), [meadow](src/meadow.ts) and [boat flow](src/boatFlow.ts) control environmental effects.

## License

Vesper’s original source code is available under the [MIT License](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for the separate terms and credits for dependencies, models, textures, recordings and terrain data.
