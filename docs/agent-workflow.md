# Agent-assisted development

The original developer described a recurring disconnect after pairing and supplied an Antigravity plan and its generated HTML. The plan proposed four parallel roles. This repository records a subsequent refactor with Codex. It makes no assumptions about the number of agents that executed the original plan.

## Decisions and feedback

1. **Define acceptance conditions.** The user approved a standalone web app, a 3D preview and a hardware-free demo. The broader name RazerWebHub leaves room for new devices. The first release keeps one product family in its allowlist.
2. **Review generated code.** The prototype marked the device connected before synchronization. A synchronization error could be swallowed. The refactor requires a valid DPI reply before promoting a candidate. The protocol review also identified differences in the stage table and high polling rate commands.
3. **Generate and check small modules.** The agent implemented the codec, queued link, virtual peripheral, settings controller and UI in stages. The virtual device allowed repeatable failures without touching hardware.
4. **Inspect rendered output.** In the first desktop screenshot the tire hid the wheel LEDs. Narrowing the tire exposed the two light rings. A wider lower diffuser and a fading light plane made brightness easier to see.
5. **Use failures to improve tests.** The browser suite initially passed six of seven scenarios. Export was waiting for a profile that had never been saved. Blurring the text field rebuilt the button before the click arrived. The fix excludes name edits from global settings rendering. An assertion now checks the export button immediately after saving and again exercises persistence through reload.
6. **Publish the evidence.** The [verification report](verification-report.md) separates local tests from hardware checks. The [commit history](https://github.com/liwang2013/RazerWebHub/commits/main/) records implementation stages.

The prompts in this repository are edited task specifications for reuse. They omit personal data and internal execution details. They are not transcripts or benchmarks of competing models.
