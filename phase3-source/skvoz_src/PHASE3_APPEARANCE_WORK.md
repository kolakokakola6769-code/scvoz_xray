# Phase 3 — persistent appearance cache (work in progress)

This phase is intentionally focused only on preserving the selected target's visible appearance. Phase 1 neural object recognition and Phase 2 visual odometry are not merged into this working archive yet, per the user's instruction to complete appearance first and combine phases at the end.

## Implementation in this iteration
- Captures a crop of the target while tracker state is `visible` or `partial`.
- Applies the target-indexed low-resolution tracker mask as alpha to reduce background spill.
- Keeps the cutout per target ID in a canvas cache.
- During `xray` or `lost`, paints the cached appearance at the tracker-predicted location, with confidence-based opacity.
- Captures before HUD overlay rendering to avoid baking labels/boxes into the cached object.

## Limitations
- The mask is low resolution (48×27), so edges can be rough.
- If the target was not sufficiently isolated while visible, the cached cutout may contain some background.
- The cache is a last-visible-frame 2D appearance memory, not a true 3D reconstruction and cannot reveal surfaces never observed by the camera.
- Full dependency install/build and real-device validation were not performed; node_modules is absent in this workspace.
