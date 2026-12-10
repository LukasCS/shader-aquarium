# Shader Aquarium

Twelve fragment shaders written by hand in GLSL. No pictures and no video are loaded: every pixel is computed on
the graphics card, again for every frame.

**See it live: https://lukascs.github.io/shader-aquarium/**

![The gallery of twelve live shaders](docs/gallery.png)

Click a tile to see the shader large, next to its code and a short note on how it works.

![The large view with the code of the shader beside it](docs/large_view.png)

## The twelve

| # | Shader | Technique |
|---|---|---|
| 1 | Camanchaca | Layered noise for the coastal fog of northern Chile, one layer per dune ridge |
| 2 | Caustics | Three warped wave patterns multiplied, so bright lines appear where they agree |
| 3 | Toon planet | Ray and sphere intersection, light in three flat steps, ink outline; the pointer moves the sun |
| 4 | Salt crust | Voronoi cells with the distance to the second nearest seed for the ridges |
| 5 | Lava | Domain warping: noise bent by noise, twice |
| 6 | Atacama night | Three layers of twinkling stars and a Milky Way band of noise |
| 7 | Swell | Seven rows of waves drawn back to front, each a sum of sines, foam on the crests |
| 8 | Ray-marched shapes | Signed distance functions, smooth minimum, soft shadows; the pointer moves the camera |
| 9 | Aurora | Vertical streaks of noise, stretched and faded upwards |
| 10 | Rain on a pond | One raindrop per grid cell; the rings bend the reflection through their slope |
| 11 | Old television | Barrel distortion, colour fringes, scan lines and noise over a test picture |
| 12 | Mandelbrot dive | A zoom into the edge of the set with smooth escape-time colouring |

## How it is built

| Part | File | What is in it |
|---|---|---|
| Shaders | `web/shaders.js` | The 12 shaders and the noise functions they share |
| Page | `web/index.html` | The gallery, the large view and about 150 lines of JavaScript; no library, no build step |
| Browser check | `tools/see_it_run.py` | Headless Chrome: every shader must compile and every tile must show a picture |
| Release | `.github/workflows/pages.yml` | Publishes `web/` to GitHub Pages on every push |

Decisions worth a look:

- **One WebGL canvas for 12 tiles.** A browser allows only a few WebGL canvases on one page. Here one canvas draws
  each shader small, and the result is copied into the 2D canvas of its tile.
- **Half of the tiles per frame.** Even and odd tiles are drawn in turns, and tiles outside the window are not drawn
  at all, so twelve shaders stay smooth on a weak graphics card.
- **One triangle, no buffers.** The vertex shader builds a triangle that covers the screen from the number of the
  vertex alone, so no vertex data is uploaded.
- **Each shader is one function.** A shader only defines `vec3 scene(vec2 p)`. The page adds the shared noise
  functions before it and the colour correction after it. A thirteenth shader is one more entry in the list.

## Run it on your computer

```sh
python -m http.server -d web        # then open http://localhost:8000
python tools/see_it_run.py          # the browser check (needs: pip install playwright)
```

## License

MIT. See `LICENSE`.
