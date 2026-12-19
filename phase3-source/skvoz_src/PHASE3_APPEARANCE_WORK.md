# Phase 3 — persistent object appearance

This phase is intentionally limited to preserving the selected target's visible appearance. Phase 1 recognition and Phase 2 observer-motion compensation remain separate and are not merged here.

## Implemented in this revision

- Uses the browser Canvas 2D API to capture a crop of each selected target while it is fully visible.
- Applies the target-specific 48×27 tracker mask as an alpha channel, producing a transparent cutout rather than storing the whole camera frame.
- A partial, lost, or weakly segmented frame cannot replace the last usable full appearance. A capture is accepted only while the track is `visible` and at least four mask cells belong to that target.
- Reuses the low-resolution and crop mask canvases between animation frames to reduce repeated allocations.
- Keeps the cutout per target ID and draws it at the tracker-predicted position while the target is `xray` or `lost`.
- Clears cached cutouts when the camera session or selected target set is reset, preventing a new target from inheriting an old object's picture.
- Added focused tests for the appearance-capture gate.

## Validation

- TypeScript check: passed.
- Vite development build: passed.
- Appearance-capture unit tests: run in the phase-3 check workflow.
- Existing tracker regression test `cube stays locked under a moving cup` currently fails (`lost` instead of `xray`). That concerns the separate tracking/motion behavior, so it has not been changed as part of this appearance-only phase.

## Limits

- The alpha mask still comes from the current color-based tracker and is only 48×27 cells; object edges and separation can be approximate.
- This is a 2D appearance memory of surfaces previously seen by the camera, not true 3D reconstruction.
- A normal RGB camera cannot reveal surfaces that were never observed or determine the exact shape of an object fully hidden behind an opaque cover.
- No external cloud vision API is called and no API key is required; the capture and compositing use the browser's Canvas 2D API.
- No Android APK or physical-device camera test has been performed.
