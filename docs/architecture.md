# Architecture

```mermaid
flowchart TD
    UI[Settings editor] --> D[Validated draft]
    D --> V[Three.js or SVG preview]
    D -->|Apply changes| C[Controller]
    C --> P[90-byte report codec]
    P --> Q[Serialized Link]
    Q --> M[Virtual mouse]
    Q --> H[WebHID port]
    M --> R[Response validation]
    H --> R
    R --> C
    C -->|Read-back| S[Applied snapshot]
    S -->|Discard| D
```

- [Settings](../src/settings.ts) defines the editable fields, allowed ranges and JSON validation. The UI keeps separate draft and applied values. Profiles live in local storage.
- [Controller](../src/device/controller.ts) discovers readable controls. Unsupported commands can disable a feature. Invalid transport data terminates the session. A temporary DPI override is kept separate from the stored stage table.
- [Link](../src/device/link.ts) serializes a request, a short wait and a response. Busy replies allow up to three retries. A timeout closes the link so queued commands cannot consume a late response.
- [Virtual mouse](../src/device/mock.ts) implements the same exchange interface with in-memory registers and an ordered fault list. It uses the same packet codec. Independent byte assertions and injected browser fixtures check assumptions the two sides could share.
- [Renderer](../src/renderer/mouse.ts) builds cross-sections for the crown, switches and flared grip. The [surface builder](../src/renderer/construction.ts) projects shared SVG outlines onto height profiles and bevels their edges. Shell choice is a local preview preference and never enters the HID controller. The scene uses a separate orbital camera, clickable meshes and emissive strips. Static poses skip redundant renders.
- [Build](../vite.config.ts) inlines the application and third-party notices. The release and Pages serve the same HTML.

To add a product, introduce its identifiers, valid commands, supported ranges and model as a separate capability definition. Add independent packet fixtures and check a real unit before claiming support. Changing the USB filter alone could send invalid commands to a different device.
