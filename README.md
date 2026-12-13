# Mathematics in Motion

An interactive collection by Peter Yi Wei. Select a drawing to change a
parameter in a preview, or select the title to open the full study.
In the homepage carousel, drag to rotate, or focus the drawing and use
the arrow keys. Space starts and pauses the animation.

## Collection

| Project | Mathematics |
| --- | --- |
| [Forma](projects/forma/) | Hear how a pencil on a Riemann surface turns a melody into chords. Explore twelve pieces on surfaces of genus zero, one, and two. |
| [Mathematical Shanshui](projects/mathematical-shanshui/) | Sample five complex slices of a plane curve to paint a landscape. |
| [Real Brill–Noether Explorer](projects/real-brill-noether/) | Track the fibers of degree-four pencils on genus-six curves. |
| [Elliptic Beats](projects/elliptic-beats/) | Map rational points on an elliptic curve to pitches on a period circle. |
| [Bach on a Torus](projects/bach-on-a-torus/) | Hear how the pitch winding changes across the 35 bars of BWV 846. |

The Forma preview pairs four points with four piano keys. It loops through
twelve chords from Chopin’s *Prelude in A major* at two seconds per chord.
Open the preview and choose **Sound** to listen. Use **Next chord** to step
through the music. Select a colored point or key to pause and hear one note,
or focus the drawing and press 1–4.
The **Genus** slider changes the surface while keeping the melody.

The full Forma project opens in **Pencil studio → Brill–Noether**.
Select **Dmaj7 · bar 4** to hear the four notes that map to a single point on
the sphere. Change the degree to hear how the harmony changes.

The studio also includes **Differentials**, **Perform**, **Compose**, **Draw**,
and **Score path**. Use **Rubato** to adjust the phrasing and **MIDI** to export
a performance. Choose **Scores** for music by Bach, Mozart, Chopin, Beethoven,
Debussy, and Rachmaninoff.

## Local preview

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1`
and open [localhost:8000](http://localhost:8000/). No build or package
installation is needed.

## GitHub Pages

Serve the root of the `main` branch using **Settings → Pages → Deploy from a branch**.
The site uses relative URLs and includes a `.nojekyll` file. Keep the project
directories, homepage scripts, styles, and fonts together when deploying.

## Project structure

Each study has its own `projects/<slug>/index.html`. The gallery metadata,
preview controls, and links live in `app.js`. The preview drawings in
`curves.js` and `surfaces.js` share math and drawing routines with the project
directories. `forma-preview.js` uses Forma’s degree-four pencil and voicing
algorithm for the notes. The gallery starts paused when the browser requests
reduced motion. All previews start silent.

Forma, Mathematical Shanshui, and Real Brill–Noether use their browser
distributions. Elliptic Beats uses the complete HTML export with the
elliptic-curve calculations separated into `ec.js`. Bach on a Torus uses
`projects/studies.css` for its standalone layout. All five pages use
`projects/collection.css` for return navigation.

Music is synthesized in the browser. Score credits are retained in the
projects. Newsreader and DM Sans are distributed under the SIL Open Font
License. Both licenses are included in `fonts/`.
