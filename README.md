# getdima.co.uk

Source code for **getdima.co.uk**, my website for small businesses that need a website. I build quick, affordable websites for businesses in Liverpool and across the UK.

**Live site:** [getdima.co.uk](https://getdima.co.uk)

## What is on the site

The site is one page with these sections:

| Section | Content |
| --- | --- |
| Hero | Introduction, portfolio and quote links, and a 360° street with eight shops, each with its own building and people at work |
| Services | Custom design, affordable pricing, domain and hosting, SEO, useful features, support |
| Portfolio | Live client sites: [Da Gurkha](https://dagurkhafinedining.com/) and [Momo's](https://momoslvp.com/), plus the [Hot Honey](https://animated-clafoutis-02aefe.netlify.app/) demo |
| My process | Six steps from first contact to launch: idea, price agreement, content and development, review, hosting and SEO setup, payment and launch |
| Testimonials | Client reviews, with swipe and dot navigation on mobile |
| About | Who I am |
| Contact | Project inquiry form and contact details |

## Features

- **Project inquiry form.** The client selects the business type, service, project size, timeline, budget range and the features they need, and describes the project. The server formats the answers and sends them to my inbox by email (Nodemailer and Gmail), as plain text and HTML. The reply-to address is the client's email.
- **Form protection.** Server-side validation and cleaning of the input (`validator`), a limit of 5 submissions per IP address in 15 minutes (`express-rate-limit`), and a hidden honeypot field against bots.
- **Spam protection for contact details.** The email address and phone number on the page are hidden from simple bots.
- **Security headers.** Helmet sets HTTP security headers and a Content Security Policy.
- **Animations.** Scroll animations with AOS, and the "My process" steps highlight while you scroll.
- **SEO.** Meta description, Open Graph tags, structured data (JSON-LD), `sitemap.xml` and `robots.txt`.

## Tech stack

- Node.js and Express
- HTML, CSS and vanilla JavaScript
- Three.js for the street, bundled locally with esbuild
- Nodemailer, Helmet, express-rate-limit, validator, dotenv
- AOS 2.3.4 (scroll animations, served from public/vendor with its MIT licence)

## Project structure

```
MyWebPortfolio/
├── scripts/build.mjs  # Bundles the street and prepares compressed HTTP responses
├── server/
│   ├── assets.js      # Compression and browser caching for static files
│   └── server.js      # Express server: static files, inquiry form, security
├── public/            # index.html, style.css, images, sitemap.xml, robots.txt
├── art/               # Sources for the 3D people, houses and sign fonts (not needed to run the site)
│   ├── sculpt.py      # Sculpting tools for Blender
│   ├── people.py      # Bodies, clothes, hair and the export
│   ├── cast.py        # The eighteen characters
│   ├── build.py       # Walls, windows, roof tiles, mouldings and baked light
│   ├── houses.py      # The eight buildings
│   ├── sky.py         # Paints the drifting clouds
│   ├── people.blend   # The finished characters, to open in Blender
│   └── fonts.mjs      # Fetches the sign fonts
├── src/
│   ├── assets.js      # Versioned URLs, model decoding and startup scheduling
│   ├── street.js      # Street layout, painted shopfronts, lanterns and plants
│   ├── houses.js      # Loads the eight buildings and paints brick, plaster, timber and tiles
│   ├── fronts.js      # Signs, awnings, lamps and pavement props
│   ├── paint.js       # Canvas signs, menu boards and shopfront textures
│   ├── rooms.js       # Room shells, shapes, materials and lamplight
│   ├── interiors.js   # Furniture and goods inside each of the eight shops
│   ├── stories.js     # Small objects, illustrated notes and other details specific to each shop
│   ├── people.js      # Loads the sculpted people; skeleton, springs, balance and footsteps
│   ├── staff.js       # Who works in each shop and their routines
│   ├── skies.js       # The light and colours of each time of day, dry and in the rain
│   ├── faces.js       # Draws the eyes, brows, mouth and blush
│   ├── passers.js     # The two people out for a walk, and their umbrellas
│   ├── weather.js     # Sky, reflections, rain, drips and the rainbow
│   ├── wildlife.js    # Sparrows on the wires and moths near the lamps
│   ├── wind.js        # The breeze in the curtains, trees, vines and clouds
│   ├── hero.js        # 3D renderer and rotation controls
│   └── script.js      # Animations, testimonials slider, form submit, contact protection
└── package.json
```

## Run locally

Use Node.js 18 or newer. `npm install` and `npm start` both build the hero, so it is ready however the server is started.
After editing the street or its controls, run `npm run build` and refresh the page.
Restart Express after rebuilding to pick up the new compression manifest. During development
the server can still serve changed files directly.

The page starts independently of Three.js. While the street is in view, the browser loads
the bundle behind the existing poster. The build generates versioned asset URLs and separate
Brotli and gzip variants under `public/cache/http/`. Deploy with `npm start` and serve
through Express to use them. The original model files remain usable on a plain static host.
Lossless WebP copies of page images live in `public/images/optimized/` alongside the original
PNG sources in `public/images/`. Update both when replacing a page image.

Browsers without WebGL 2 show a still render from `public/images/street/`.
The painted shopfronts, sky and foliage use generated textures in that folder.
The rooms behind the windows are real 3D geometry.

The people are sculpted by a script in Blender 5. After editing `art/cast.py`, rebuild `public/models/people.bin.gz`
(about 30 seconds):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python art/people.py --
```

The buildings work the same way. After editing `art/houses.py`, rebuild `public/models/houses.bin.gz` (about 30 seconds):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python art/houses.py --
```

The clouds and the sky behind them are painted by `python3 art/sky.py` (needs numpy and Pillow).

Each shop has its own sign lettering from Google Fonts, stored in `public/fonts/signs/` with the licence.
If you add a character the signs don't use yet, add it to `art/fonts.mjs` and run `node art/fonts.mjs`.


Drag horizontally to orbit the block, or use the arrows to move one shop at a time.
Click a shop to focus on it, and click again to look inside. At the window, move the
mouse or swipe to look around the room. On a touchscreen, spread two fingers over the street
to enter the current shop. Spread again to zoom in up to 2.5×. Pinch inward to zoom out and
return to the street. With the street focused, use the arrow keys to
move, Enter to go closer, and Escape to step back. The rain button and the time button (evening, night, day) are independent. Both
changes take a few seconds; the colours of each hour are in the table at the top of `src/skies.js`.
Each act in `src/staff.js` places the tool first (a spout over a bucket, a blade on a board), and the hands, fingers and elbows follow.
Faces are drawn in the shader from the values in `art/cast.py`, so people can blink, smile, talk and look up when you come to the window.
The street targets 60 frames a second (30 at rest on touch screens) and pauses when the hero is off screen or the tab is hidden.
The page opens on a rainy night. The bakery sign flips at nightfall and moths gather near a few lamps.
Sparrows perch on the wires on dry days. Rain sends Mori’s cat under the eaves and closes the bookshop door.
Reduced motion skips camera easing, freezes the street and raindrops, and changes the time and weather at once.

1. Install the dependencies:
   ```bash
   npm install
   ```
2. Make a `.env` file in the project root:
   ```
   EMAIL_USER=your-gmail-address
   EMAIL_PASS=your-gmail-app-password
   ```
   `EMAIL_PASS` must be a Gmail App Password, not the normal account password.
3. Start the server:
   ```bash
   npm start
   ```
4. Open http://localhost:3000.

The server uses the `PORT` environment variable if it is set. Otherwise, it uses port 3000.
