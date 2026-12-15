# From a pairing failure to acceptance tests

| Work item | Dependency | Acceptance condition | Evidence |
| --- | --- | --- | --- |
| Bound the target | User report | Only the intended USB and receiver IDs are eligible | [Discovery tests](../tests/unit/transport.test.ts) |
| Separate report encoding | Prototype and reference review | Preserve returned IDs and verify length, CRC and command identity | [Codec](../src/device/protocol.ts) |
| Model failures | Report contract | Deterministic busy, timeout, mismatch and disconnect behavior | [Virtual mouse](../src/device/mock.ts) |
| Gate connection | Link and codec | Opening a handle with invalid replies never shows Connected | [Injected browser devices](../tests/e2e/workflows.spec.ts) |
| Edit settings | Validated snapshots | Preview without physical writes, verify supported settings on apply | [Controller](../src/device/controller.ts) |
| Build the preview | Draft settings | Inspect top, side and 3D views, and keep controls available without WebGL | [Viewer test](../tests/e2e/browser.spec.ts) |
| Package and publish | Passing build and tests | Open the file with the network disabled and publish only passing builds | [Workflow](../.github/workflows/ci.yml) |
