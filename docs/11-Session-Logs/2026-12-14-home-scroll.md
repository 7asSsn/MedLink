
### 2026-12-14 – Home scrolling and controls

Responsive Home grid, short-screen sidebar, mobile nav clearance, native summary disclosures and one-time React Bits Fade Content card reveals with reduced motion support. Anatomy remains stationary. Local emulator QA on port 5234: 37 Playwright tests passed including EN/AR wheel scrolling and keyboard input. Simulated touch reached 977/977 at 390×844. Build passed with bundle warnings. Full scroll lock was not reproduced. Physical device verification pending.

Home now uses adapted React Bits ScrollReveal for measurement and emergency copy only. Verified scroll and reduced motion in Playwright, build passed.

Home anatomy now has a one-time 1.1s fade and rise after the artwork loads in view, then stays still. Reduced motion bypasses the entrance. No WebGL or scroll handlers added.

Entrance includes perspective rotateY from -18 degrees through +3 to rest. CSS on existing static artwork.

Home card finish option 2 applied. Frosted white-to-blue gradient and soft blue shadow via SpotlightCard style props. Checked desktop light and mobile dark with synthetic data.

Removed layered inset shadows on the glass surface and old gray hover. Verified blue wrapper shadow on hover in Chrome.

Home now uses a transparent full-length PNG adapted with ImageGen from the supplied 02_Front_Three_Quarter SVG embedded raster. Original files unchanged. CSS entry 1.45s and 5px hover lift, reduced motion supported.

Owner reverted the half-body crop. Home shows the full transparent figure with entrance and hover motion.

Home restored to original static anatomy.webp, neutral blue and faded at waist. No entrance or hover motion on artwork.

Home now shows only the upper body from five supplied illustrations with traced silhouette masks. Drag or arrow keys cycle eight views including mirrored sides. No panel, controls, labels or autoplay.

Home now uses a one-time 45 degree illustrated turn and pointer-local cyan lighting. Front and three-quarter images on a shallow WebGL surface, Canvas fallback, no drag or controls. Reduced motion starts at the final pose.
