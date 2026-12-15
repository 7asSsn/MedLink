# Third-party notices

## React Bits (https://reactbits.dev)

Copyright (c) David Haz

Licensed under the MIT License with the Commons Clause License Condition v1.0 ("MIT + Commons Clause").

Files in this project that say they are adapted from React Bits (verified by their header comments):

- `src/ui/ferrofluid.jsx` (Ferrofluid; styles in `src/ui/ferrofluid.css`)
- `src/ui/hold-button.jsx` (Hold Button)
- `src/ui/scroll-reveal.jsx` (Scroll Reveal, adapted word fade and blur)
- `src/ui/fade-content.jsx` (Fade Content)
- `src/ui/liquid-glass/GlassSurface.jsx` and `SpotlightCard.jsx` (Glass Surface, Spotlight Card; source unchanged, upstream CSS alongside; MedLink props and wrapper in `src/ui/liquid-glass/glass-card.jsx`/`.css`; upstream licence text kept verbatim in `src/ui/liquid-glass/LICENSE.md`)

The components in `src/ui/motion/` are MedLink's own implementations inspired by the React Bits catalogue; they contain no React Bits source.

### MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### Commons Clause License Condition v1.0

Without limiting other conditions in the License, the grant of rights under the License will not include, and the License does not grant to you, the right to Sell the Software.

For purposes of the foregoing, "Sell" means practicing any or all of the rights granted to you under the License to provide to third parties, for a fee or other consideration (including without limitation fees for hosting or consulting/support services related to the Software), a product or service whose value derives, entirely or substantially, from the functionality of the Software. Any license notice or attribution required by the License must also include this Commons Clause License Condition notice.

> Note: wording reproduced from the published MIT and Commons Clause texts; confirm against the upstream React Bits LICENSE before external distribution.


---

## Male anatomy figure by C.J. Goldman (Home 3D anatomy model)

Files: `frontend/public/design/goldman/Goldman.glb` and the rendered fallback `PulseTurn.png`
(credits kept alongside in `frontend/public/design/goldman/credits.txt`).

"Male anatomy figure" by C.J. Goldman, https://sketchfab.com/3d-models/male-anatomy-figure-e39449c8c59346788834b94706faf4bb,
licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

- Obtained as a version reduced to 150,000 triangles via https://plan.tattoo/guides/free-3d-body-models.
- Adaptations by MedLink: decoded the Draco compression, changed framing, material and lighting, added motion
  and rendered the fallback image.
- Keep this attribution wherever the model or its renders are distributed.

## BodyParts3D (Home 3D anatomy turntable)

Files: `frontend/public/design/anatomy-turntable/frame-000.webp` … `frame-047.webp`

BodyParts3D, © The Database Center for Life Science, licensed under
[Creative Commons Attribution 4.0 International (CC BY 4.0)](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html).

- Source: [BodyParts3D v4.0 PART-OF OBJ archive](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/data-8.html)
- Adaptations: selected the skin, thoracic bones, lungs, heart structures and trachea from the original meshes;
  translated and scaled the geometry together, applied custom materials, and rendered a transparent 48-angle
  turntable (7.5° per frame). The editable OBJ/MTL sources are kept outside the web bundle and this repository.
- Keep this attribution wherever the adapted scene or renders are distributed.
