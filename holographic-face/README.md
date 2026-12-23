# Holographic face

**[Brenda](#brenda)** is the default website character. **Alice** remains available in the Model picker. Alice’s mesh is `head.bin`. [View Alice from seven angles](../portrait-review/Website-Original.jpg).

Mount Face inside a centered, isolated grid with visible (controls hidden) and inset (the accumulated ring thickness as a fraction of the short side). The component sits behind the rings and never captures pointer events. Three.js loads on demand. Tune pose and motion in scene.js, color and the model-space fade in chrome.frag.

head.bin is a modified [MakeHuman base](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) with [MakeHuman targets](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/) per file headers. Based on work by Data Collection AB and Manuel Bastioni. Applied macrodetails african-female-young (0.78), caucasian-female-young (0.22), left/right cheek-bones-incr (0.4), mouth upper/lower lip height increases (0.32/0.24).

## Mesh and artwork

Alice uses a single subdivided head and neck. The profile sets the depth of the brow, nose, lips, chin and back of the skull. The lifted front portrait anchors the width of the face and the position of the eyes and mouth. The ear rims, cheeks and jaw were refined through the turn. The artwork supplies the brows and lashes.

Both textures come from artwork supplied for this page. The CC0 statement above applies to the MakeHuman geometry only.

- `portrait.png` is the unchanged 408 × 534 front portrait.
- `views.webp` is a 1272 × 920 atlas of the two three-quarter views, both profiles and the views from above and below. Colors extend past each silhouette to keep the paper background out of the filtered edges.

The little-endian `head.bin` stores the vertex count and index count as two uint32 values, followed by float32 XYZ positions and uint16 triangle indices. Each remaining block contains one record per vertex in the order listed in `scene.js`.

- Each projection stores normalized uint16 texture coordinates and visibility. The front projection adds a fourth value for ambient occlusion. Coordinates start at the top left.
- Each overlap stores four signed bytes. These give a pair of XY offsets in fifths of a pixel, one for each adjoining view. They keep shared features aligned as the texture weights change.

## Material and fallback

The vertex shader in `scene.js` selects the nearby views and applies their alignment offsets. The fragment shader in `chrome.frag` weights each view by how much of the surface it could see. It restores color saturation during blends, shades creases and uses the surface normals for moving highlights. The neck fades into grain while the lowered chin stays opaque.

Moving the pointer toward either side of the viewport turns the head to a full profile. Vertical motion near the center tilts it between the views from above and below. Check intermediate poses as well as the seven reference views after editing the geometry or artwork. Render `still.png` from Alice against transparency with reduced motion enabled. The component uses that image if loading or WebGL initialization fails.

## Optional Mint head

The Model picker defaults to Brenda and remembers the choice alongside the ring settings. Choosing Mint head loads [Mint’s Female Head Base Mesh](https://mint.gg/free-3d-models/female-head-base-mesh) (CC0 1.0). The local `mint.glb` is the source mesh with unused materials and textures removed.

The browser loads `mint.bin` only when Mint head is selected. It uses the same binary layout as Alice, with its own 9,505 vertices and 19,006 triangles. The GLB’s UV seams were welded, then the face, ear rims, jaw and neck were reshaped for the lifted pose using facial landmarks and Alice’s contours as guides. The fitted mesh contains per-view texture coordinates, surface visibility, ambient occlusion and alignment offsets for the shared portrait and atlas.

The `MINT` path in `chrome.frag` adjusts the far cheek, eyelids, nose and lips as the viewing angle changes. In the middle of a downward nod, a level projection on the bridge of the nose fills the area hidden in the tilted views. Keep the shader calibration and baked coordinates together when replacing the mesh.

## Brenda

Meshy 7.5 generated Brenda from the supplied front, left three-quarter and both profile views. The untextured model is Meshy task `01a2a494-7cb2-71c5-901a-48bc5497d812`. The [Meshy still](../portrait-review/Brenda-Meshy.png) serves as the fallback if WebGL fails.

The picker loads `brenda.glb` (110,000 triangles) on demand. The scene accounts for the lift already present in the bust and fades out the shoulders. Brenda uses normal-based lighting in `brenda.js` because the imported geometry lacks Alice’s projection coordinates.

Brenda’s five-bone rig is created at runtime in `rigBrenda`. The bust stays fixed, three neck joints distribute the turn, and the head carries most of the nod. Skin weights follow the jawline to keep the face rigid. The original GLB remains unchanged.

Brenda follows the pointer with a 250 ms delay and turns up to 60° in either direction. With controls hidden, click or tap the artwork to toggle her eyes. The vertex shader lifts the sculpted lashes. The fragment shader projects the eyes from the [generated portrait](../portrait-review/Brenda-Gaze.png) onto the Meshy eyelids in head space. The chin eases down as the eyes open. Reduced motion switches the lids instantly.
