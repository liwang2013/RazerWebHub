# Hardware compatibility

| Path | Status |
| --- | --- |
| Virtual Basilisk V4 Pro | Tested in the offline browser suite |
| USB, 1532:00e2 | Experimental, physical verification pending |
| 2.4 GHz receiver, 1532:00e3 | Experimental, physical verification pending |
| Bluetooth, docks, other products | Outside the current allowlist |

The [MacRazer device tables](https://github.com/SorcRR/MacRazer/blob/master/Sources/MacRazer/RazerDevices.swift) and [protocol tests](https://github.com/SorcRR/MacRazer/blob/master/Tests/MacRazerTests/RazerProtocolTests.swift) informed implementation choices. Reports for the native app are separate from browser compatibility.

## Manual check for each connection mode

1. Record OS, browser, firmware and connection mode. Close competing control apps. Do not include serial numbers or identifying logs.
2. Connect, confirm the correct mode, and compare active DPI, battery and polling rate against known settings. Check Diagnostics for rejected commands.
3. Record the original value first. Change one setting, apply, refresh and compare, then restore it. Repeat separately for supported settings. Watch for polling or on-device profile changes.
4. Observe each lighting zone visually. A successful effect acknowledgement cannot establish what the LEDs actually display. The 3D lighting preview approximates the effect and uses a single color for breathing. A zone change can target the current preview effect. Brightness starts with the first readable zone.
5. Unplug while idle, check the demo indicator and reconnect. A reappearing identical browser device object may trigger a new probe. Otherwise use Connect mouse.
6. Record pass, fail or unsupported per feature. Stop after any unexpected write. A batch is not atomic. Reconnect to inspect the current settings before making changes.

Only report settings the browser can read or that you have directly observed. Discard affects pending edits only.
