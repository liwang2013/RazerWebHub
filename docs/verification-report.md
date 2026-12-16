# Verification report for v0.1.7

Local environment used Node 24, Vitest and headless Google Chrome on macOS. Playwright opened the production HTML via a file URL with networking disabled. No physical mouse was used.

| Suite | Result | What it checks |
| --- | --- | --- |
| Vitest | 25 / 25 | Key and palm curvature, packet format, queue behavior, capability handling, simulated faults, settings and invalid profiles |
| Playwright | 18 / 18 | Center key separation, underside details, enlarged grip texture and edge, standalone preview, full rotation, side keys, numbered controls, tab layout, connection status, top outline, side seam and rear lighting, shell selection and persistence, edit and discard, JSON round trip, 375 px layout, fallback, invalid and valid simulated interfaces |
| TypeScript and Vite | Pass | Strict types and one HTML output |
| USB cable and receiver | Pending | Physical behavior, firmware variations and persistence |

## Center buttons and bottom view in 0.1.7

The [black](https://www.bestbuy.com/product/razer-basilisk-v4-pro-ergonomic-optical-gaming-mouse-with-8000-hz-polling-and-chroma-rgb-wireless-black/J39HWFT2R3) and [white](https://www.bestbuy.com/product/razer-basilisk-v4-pro-ergonomic-optical-gaming-mouse-with-8000-hz-polling-and-chroma-rgb-wireless-white/J39HWFT2R9) Best Buy 3D previews show two keys behind the wheel. Version 0.1.6 rendered a single rocker on black and placed a shared marker between the two white keys. Both finishes now use the existing white key shapes. See the [oblique view](screenshots/right-front.png) and the [numbered guide](screenshots/buttons-top.png).

Four browser checks failed on 0.1.6 and passed after the changes. The [preview tests](../tests/e2e/preview.spec.ts) check the gap between the key faces on the WebGL canvas, separate markers 8 and 9, and all four side markers from 10 to 13. They sample the four feet, sensor ring and lens in [Bottom](screenshots/bottom.png), check that no numbers show through the base and check the toolbar at 320 and 768 pixels. The [fallback test](../tests/e2e/workflows.spec.ts) checks both keys and switches from Top to Bottom and back without WebGL. The underside is a visual approximation. The power and wireless switches are for illustration only.

The first Linux CI run hit the 30-second limit during the second rotation sweep. The viewer now skips the hidden base details at high camera angles. The rotation test allows 90 seconds for software rendering and still samples 25 positions per finish with the same color and opacity limits.

## Thumb button guide in 0.1.6

Version 0.1.5 rendered four thumb switches but labeled only three. The [preview test](../tests/e2e/preview.spec.ts) reproduced the missing marker. It now checks for 12 labels in 3D, 8 in Top and 4 in Side, with 12 to the right of 11 in the [side view](screenshots/buttons-side.png).

## Shell and thumb rest in 0.1.5

The [expanded Top test](../tests/e2e/browser.spec.ts) compares the white thumb rest with ten radii estimated from the photo outlines. Local Chrome at 1440 × 1200 and 2× scale measured a maximum difference of 2 drawing units. The previous build had a broken inner edge and stretched the tread across the shelf. Three patches had horizontal-to-vertical pixel variation ratios of 0.48, 0.39 and 0.33. Mapping the tread around the curve brought them to 1.16, 1.14 and 1.08. The rim scan found no stray bright edges.

Comparing the [right-front view](screenshots/right-front.png) with the [Best Buy 3D view](https://www.bestbuy.com/product/razer-basilisk-v4-pro-ergonomic-optical-gaming-mouse-with-8000-hz-polling-and-chroma-rgb-wireless-white/J39HWFT2R9) exposed ripples in both primary buttons and a highlight across the heel. The [surface tests](../tests/unit/shell.spec.ts) failed on the previous curves. They now check both key faces and seven longitudinal paths on the palm. The floor glow fades across the LED sectors and renders over the shadow. Local checks also covered the numbered list icon at 320, 375 and 1440 pixels, the 8-pixel rear seam in Side view and a full turn in Top view for each finish. The geometry is an estimate based on visual references.

## Viewer and connection status in 0.1.4

The [preview tests](../tests/e2e/preview.spec.ts) open the offline build and move the pointer through a full turn in Top view for each finish. At 15° intervals they follow five points on the model and average each RGB channel over a 7 × 7 pixel area. In 0.1.3 the bridge remained opaque but its green channel ranged from 26 to 94. The screen-space highlight was removed. The solid bridge now uses the same scene lights as the rest of the mouse. Its sampled color stayed at RGB (45, 48, 53) for both finishes. Across the five points, the largest change in any channel was 2 on white and 1 on black on local Chrome.

The side test checks the shoulder height and the interior of each white switch. The old mesh bent large triangles across a curved wall, leaving diagonal creases. Each button now has a rounded face tangent to the grip. The [side view](screenshots/side.png) retains a 5-pixel rear seam at the desktop test position.

A second visual pass compared the thumb rest with the side photographs and the [Best Buy 3D view](https://www.bestbuy.com/product/razer-basilisk-v4-pro-ergonomic-optical-gaming-mouse-with-8000-hz-polling-and-chroma-rgb-wireless-white/J39HWFT2R9). The grip now rolls outward closer to the base, with a curved transition forward of the lower switch. The diamond texture continues across the fold.

The white Side test averages red-channel samples in small patches of rubber. In the first 0.1.4 build, three pairs of patches across the missing fold differed by 0, −2 and 0. The final build measured 15, 21 and 26. Below and behind the lower switch, the largest positive difference versus the grip farther back fell from 10 to 2 on a 0–255 scale. These comparisons track the local rendering under the same lighting.

At 1440 × 950, the old Performance tab stretched the viewer's inner height from 532 to 659 pixels. It now stays at 532 pixels across all five tabs. The test also compares viewer and canvas dimensions at viewport widths of 900 and 375 pixels. Additional checks cover the 11 numbered markers, top and side views, expansion and the static fallback.

The [connection tests](../tests/e2e/workflows.spec.ts) hold the simulated chooser open to check the pending badge, then provide wired and wireless responses. They verify transport, battery, charging, unplug and rejected replies. [This header](screenshots/connected.png) shows the wireless fixture.

## Top profile in 0.1.3

The [top-view test](../tests/e2e/browser.spec.ts) failed on 0.1.2. The right grip flared near the front and pinched inward at the waist. The revised mesh follows separate curves for the shell rails and rubber edges. The side switches follow the surface of the reshaped thumb ledge.

The test measures the opaque silhouette from the wheel axis at seven cross sections in the black Top view. It normalizes the body length to 1,297 drawing units and compares the left and right radii with a photo reference. On local Chrome at 1440 × 950, the largest absolute deviation across those 14 measurements fell from 49 units to 3. The side seam still measured 6 pixels. These results describe the sampled silhouette only. The heights and material finishes remain estimates.

Rotating the model revealed a partly hidden lower thumb switch and an uneven heel above the diffuser. After adjusting the switch sockets and rear lip, we checked the [black](screenshots/black.png), [white](screenshots/white.png) and [side](screenshots/side.png) renders again. Run `npm run e2e -- --grep "top view follows"` after building to repeat the contour check.

## Side profile in 0.1.2

The white Side view exposed a wedge of dark backing between the grip and palm. At the desktop test viewport of 1440 × 950, a horizontal scan 54.5% down the canvas measured 34 dark pixels in 0.1.1. The same scan measured 6 pixels in 0.1.2 on local Chrome. This measures one slice of the rendered seam, including the change to a level side camera.

The [browser test](../tests/e2e/browser.spec.ts) also checks that the green diffuser is confined to the heel. Visual review of both sides, the front, rear, top and oblique views caught an exposed front edge and an uneven reflection at the heel. The revised model closes the front apron and interpolates surface normals at the rear join. [Inspect the side view](screenshots/side.png).

## Model checks in 0.1.1

The new shell test failed against 0.1.0 because the viewer had no finish controls. On the rebuilt file the test compares the canvases before and after switching finishes, reloads to confirm the preference and checks that changing finishes alone leaves Apply disabled. The fallback test also checks that the split front key only appears on white. Desktop and mobile images were captured from the standalone build.

The first render showed a visible break at the center of the rear diffuser and excessive grain on white plastic. Closing the rear section and reducing texture contrast corrected these artifacts. The [black](screenshots/black.png) and [white](screenshots/white.png) previews use the same viewing angle and lighting setting.

## Findings and corrections

| Observation | Correction | Check |
| --- | --- | --- |
| The original HTML set connected on open and logged bad checksums | Require a valid DPI probe and reject mismatched reports | Invalid-response browser fixture and CRC unit test |
| The prototype rebuilt stage numbers starting at one | Preserve IDs returned by the device | Zero-based and nonsequential examples |
| A high polling rate change sent one selector | Send both selectors, then read the rate | Assert command bytes and order |
| An active temporary DPI can differ from the saved stage | Expose the active value alone in this case | Override unit test |
| The first full Playwright run passed 6 of 7 scenarios | Prevent profile name blur from replacing Save before its click | Export after reload, delete, reimport, reject malformed JSON |
| The scroll wheel obscured its LEDs | Narrow the center tire | [Visual review](screenshots/overview.png) |

## Reproduce

Run `npm ci` followed by `npm run verify` with Chrome installed. The CI job uses Playwright Chromium. The [live workflow log](https://github.com/liwang2013/RazerWebHub/actions/workflows/ci.yml) tracks current results. For a focused regression run use `npm run e2e -- --grep "reimports"`.

These checks establish software behavior under controlled responses. They cannot determine why Synapse Web disconnected, prove device support, or measure real HID latency. The demo shares some encoding code with the controller. Real firmware may behave differently.
