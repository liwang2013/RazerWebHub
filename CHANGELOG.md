# Changelog

## 0.1.7

- Split the black model’s center rocker into two separate keys to match the white model.
- Numbered the center keys 8 and 9 and the four thumb buttons 10–13 on both finishes.
- Added a rotatable Bottom view with feet, sensor, switches and a circular cover, plus a static view for browsers without WebGL.

## 0.1.6

- Added the missing number 12 to the rear thumb button in the rotating guide.

## 0.1.5

- Matched the left thumb rest more closely to the top outline and wrapped the tread around its curve.
- Smoothed the primary buttons and rear shell, softened reflections and blended the underglow into the ground shadow.
- Replaced the hash on the Buttons control with a numbered list icon.

## 0.1.4

- Reshaped the thumb grip and side buttons and added a solid bridge in front of the wheel.
- Replaced screen-space highlights with standard Three.js materials and scene lighting.
- Added a numbered button guide that follows the preview as it rotates.
- Kept the viewer size consistent across tabs and moved the connection indicator next to the device name.
- Added tests for a full top rotation, side button surfaces, marker visibility, layout and simulated connection states.

## 0.1.3

- Rebuilt the right grip and thumb ledge from measured top-view outlines, with a narrower nose and a fuller rear grip.
- Smoothed the palm and heel, adjusted the wheel opening and center buttons, and refined the finish on the shells and grips.
- Added a browser check for the rendered outline at seven cross sections and refreshed both high-resolution previews.

## 0.1.2

- Refitted the shell, thumb rest, grip edges and sloped nose from side, front and rear views.
- Narrowed the rear seam, moved the diffuser to the heel and modeled the fourth thumb button.
- Leveled the Side camera and added a browser regression test for the rendered seam and lighting.

## 0.1.1

- Rebuilt the Basilisk shell, buttons, wheel, grips and palm artwork from two top-view references.
- Added black and white finishes to the Three.js viewer and static fallback. Each has a distinct button layout. The viewer remembers this choice independently of mouse settings.
- Added a browser regression test for finish changes and persistence.

## 0.1.0

- Reworked the single-page prototype into a TypeScript project with an offline HTML build.
- Added the Three.js viewer, demo profiles and a narrower diagnostics panel.
- Introduced a virtual mouse, a validated connection probe and automated verification.
- Marked USB and receiver support experimental pending physical testing.
