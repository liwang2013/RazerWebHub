# Verification report for v0.1.0

Local environment used Node 24, Vitest and headless Google Chrome on macOS. Playwright opened the production HTML via a file URL with networking disabled. No physical mouse was used.

| Suite | Result | What it checks |
| --- | --- | --- |
| Vitest | 23 / 23 | Packet format, queue behavior, capability handling, simulated faults, settings and invalid profiles |
| Playwright | 7 / 7 | Standalone preview, edit and discard, JSON round trip, 375 px layout, fallback, invalid and valid simulated interfaces |
| TypeScript and Vite | Pass | Strict types and one HTML output |
| USB cable and receiver | Pending | Physical behavior, firmware variations and persistence |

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
