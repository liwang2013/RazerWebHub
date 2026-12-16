# RazerWebHub

[![Verify and deploy](https://github.com/liwang2013/RazerWebHub/actions/workflows/ci.yml/badge.svg)](https://github.com/liwang2013/RazerWebHub/actions/workflows/ci.yml)
[**Open the demo**](https://liwang2013.github.io/RazerWebHub/) · [Download the offline HTML](https://github.com/liwang2013/RazerWebHub/releases/latest/download/RazerWebHub.html) · [Verification report](docs/verification-report.md)

An unofficial browser-based Razer mouse configurator for macOS. Explore the Basilisk V4 Pro in 3D, compare DPI stages, preview RGB lighting and save profiles locally.

**Hardware support is experimental.** The demo and simulated USB workflows have automated tests. Physical USB and 2.4 GHz receiver testing is still pending. [Compatibility and test procedure](docs/hardware-compatibility.md)

![RazerWebHub in demo mode with a rotatable mouse and controls for sensitivity, polling rate and lighting](docs/screenshots/overview.png)

### Preview the two finishes

Choose a swatch in the upper right of the viewer. Both finishes have two separate buttons behind the scroll wheel. The white model has a split front key and the black model has a continuous left key. This choice stays in your browser, separate from lighting and device profiles.

| Black | White |
| --- | --- |
| ![Black shell with two center keys](docs/screenshots/black.png) | ![White shell with two center keys](docs/screenshots/white.png) |

### Find a button

Select **Buttons** to toggle the numbered guide. The markers follow the model as you rotate it. **Top** shows 1–9, including the wheel directions. Button 8 sits immediately behind the wheel and 9 is closer to the palm. **Side** shows 10 on the lower thumb button and 11–13 along the upper row from front to rear. These numbers identify positions in the preview. They do not change device mappings.

Select [**Bottom**](docs/screenshots/bottom.png) to inspect the feet, sensor, power and wireless switches, and circular cover. The guide hides the top and side markers while the base faces you. Without WebGL, the viewer offers static **Top** and **Bottom** views.

| Top | Side |
| --- | --- |
| ![Top markers 1 through 9](docs/screenshots/buttons-top.png) | ![Side markers 10 through 13](docs/screenshots/buttons-side.png) |

The badge next to the model name shows the current connection state. A valid DPI response is required before it turns green. Connection type and available battery readings appear beside the disconnect button. [Example with a simulated wireless device](docs/screenshots/connected.png).

## Try it in a minute

1. Open the demo. It starts with a virtual mouse and asks for no hardware permission.
2. Drag the mouse, switch to **Top** or **Side**, then open **Lighting** and select **Wave**. Click the scroll wheel to open **Performance**.
3. Select **Gaming**, change a stage and choose **Apply changes**. In demo mode this updates only the simulation. **Discard** restores the last applied state.
4. Under **Profiles**, save a named preset or export it as JSON. Browser storage belongs to the current origin. Use export to move profiles between the website and local files.

| [Performance](docs/screenshots/performance.png) | [Lighting](docs/screenshots/lighting.png) |
| --- | --- |
| ![DPI and polling controls](docs/screenshots/performance.png) | ![Top view with wave preview](docs/screenshots/lighting.png) |

[Mobile layout](docs/screenshots/mobile.png) · [Diagnostic console](docs/screenshots/diagnostics.png)

## Connect a mouse

Use a WebHID-capable desktop browser such as Chrome or Edge. Connect by USB or the HyperSpeed receiver, wake the mouse and close competing device-control tabs. Select **Connect mouse** and choose the device. Successful connection replaces the demo draft with device readings. Save any preview you want to keep first.

The app checks for a usable feature-report interface and requires a valid DPI response. A browser pairing prompt alone cannot establish that the mouse is responding. If connection fails, inspect **Diagnostics** in the header. The transaction selector there applies to the next connection. The app never requests a serial number or sends device data to a server.

**Apply changes** can modify onboard settings. Start with one reversible change. Available controls depend on the device replies. Lighting effects need visual confirmation. Refresh clears pending edits. A partial write may persist even if a later step fails.

For offline use, open the standalone release in a browser. If local files cannot access WebHID, put the HTML in an otherwise empty folder and run `python3 -m http.server 8000 --bind 127.0.0.1` there. Open [the local page](http://127.0.0.1:8000/RazerWebHub.html).

## Development

Use Node.js 22.12+ and npm. Local end-to-end tests use installed Google Chrome. For the same Chromium setup as CI, run `npx playwright install chromium` and `CI=1 npm run verify`.

```sh
npm ci
npm run dev
npm run verify
```

`npm test` runs Vitest. `npm run build` type-checks the source and bundles everything into `dist/index.html`, including Three.js, icons, CSS and fallback artwork. `npm run e2e` opens that file offline with Playwright. GitHub Actions deploys passing builds from main to Pages.

## How this was built

The first HTML prototype grew out of a Synapse Web pairing problem. A coding agent helped split the prototype into a device protocol, connection manager, virtual mouse, settings editor and procedural Three.js viewer. The [development log](docs/agent-workflow.md) follows a concrete regression from a failing browser test through its fix. See also the [initial brief](prompts/initial-plan.md), [task breakdown](docs/task-decomposition.md) and [architecture](docs/architecture.md).

## Credits and license

The WebHID implementation draws on device specifications from [MacRazer](https://github.com/SorcRR/MacRazer) and HID protocol conventions documented by [OpenRazer](https://github.com/openrazer/openrazer). RazerWebHub runs independently in the browser without either project as a dependency.

This implementation builds on the original WebHID HTML prototype. The procedural model approximates the top, side, front, rear and bottom views. The dimensions are estimates from images. No vendor CAD file or source photographs are bundled.

[MIT](LICENSE) for this project. The standalone file includes notices for [Three.js](https://github.com/mrdoob/three.js) and [Lucide](https://lucide.dev/). Razer and Basilisk are trademarks of their respective owners. RazerWebHub is an independent project, unaffiliated with Razer Inc.
