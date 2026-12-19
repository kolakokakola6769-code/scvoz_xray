# Сквозь — X-Ray rework (working source revision)

## Changes implemented in source
- Added a coarse-grid global image-motion estimate (luminance SAD search) between frames.
- Before color blob matching, the tracker shifts already-seen target predictions by the dominant image-plane motion. This aims to reduce confusing camera movement with target movement.
- Replaced the cuboid wireframe marker with a smooth translucent silhouette-like renderer.

## What this does not yet implement
- This global motion estimate is not full visual odometry; it may fail with low texture, changing exposure, large camera motion, or a scene dominated by the target.
- Tracking remains color-signature/heuristic based, not arbitrary neural object segmentation. Occlusion support is predictive and can lose the target.
- The new smooth silhouette is a stylized prediction based on track box proportions, not an exact likeness/photorealistic 3D reconstruction of an object hidden behind an opaque cup.
- A single ordinary RGB camera cannot directly observe an object while it is completely occluded. Exact reconstruction would require further model integration and evidence/sensors.

## APK build
This is a React/Vite web source project, not a native Android Gradle project and does not include an APK.
1. Install Node.js 22+.
2. In the project folder run `npm ci` then `npm run build` (the workspace build also runs its DB migration script).
3. Deploy the built web app to an HTTPS origin.
4. Use https://pwabuilder.com and package the deployed PWA for Android. It does not convert an arbitrary source ZIP directly into an APK.

No Android APK build or device-camera QA has been performed in this environment.
