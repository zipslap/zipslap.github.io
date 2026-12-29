# zipslap.github.io

My portfolio: a 3D model of west London with a flag for each project. Lift a block and its lid opens on what the project does. https://zipslap.github.io

No build step. Any static server will do: `python3 -m http.server`, then open it.

- `index.html` the map, `projects.html` the plain list (and what people see if 3D cannot run), `about.html` About, CV and contact.
- `app/projects.js` every word about every project. `app/acts.js` what is inside each block. `app/table.js` turning, lifting and the camera. `app/city.js` the model. `app/list.js`, `app/about.js` the plain pages.
- `data/` the model (gzipped) and the CV text. `img/` project pictures. `assets/share.jpg` the picture shown when the link is shared.
- `notes/` a running log for each project. `UPDATING.md` what to do when a project changes.

The CV PDF is kept out of this repository on purpose: it carries a phone number.

Map: © OpenStreetMap contributors (ODbL); Environment Agency LIDAR Composite (OGL v3). Heights are stretched by half so the roofs read at this size. Three.js (MIT) and the fonts (SIL OFL) are in `vendor/`.
