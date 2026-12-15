# Working on RazerWebHub

Start with the reported behavior and identify the smallest reproducible case. Use the virtual mouse or an injected browser device for tests. Keep real-device writes behind the user's Apply action.

- Keep device-specific facts in the protocol and controller modules. Preserve returned stage IDs and cap input to the supported range.
- Keep permission requests inside a user action. Never broaden the product filter as a workaround for a failed probe.
- Render a preview without a mouse, network, or installed application. Keep serial numbers and private logs out of fixtures.
- Run `npm run verify` before a release. Add a failing case for each fix and record what changed in the verification report. Run `CAPTURE=1 npm run e2e` to replace screenshots only when needed.
- Check a desktop and narrow layout, offline HTML, and the fallback. State the test environment and leave physical hardware checks pending until there is direct evidence.
