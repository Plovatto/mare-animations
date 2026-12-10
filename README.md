# Maré

Animated WebGL backgrounds: 3D silk, mesh gradient, aurora, liquid metal, flowing lines, lava blobs, layered waves, terrain dunes, flow fields and ribbons. Zero dependencies, typed, with a vanilla API, a web component and a React component.

**[Live demo](https://plovatto.github.io/mare-animations/)**

## Install

```bash
npm install @plovatto/mare-animations
```

## Usage

```html
<canvas id="bg" style="position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1"></canvas>

<script type="module">
  import { Mare } from '@plovatto/mare-animations'

  const bg = new Mare('#bg', { preset: 'silk' })

  bg.set({ colors: ['#0a3d91', '#4dd0e1', '#d6fbff'] })
  bg.preset('aurora', { duration: 2000 })
</script>
```

Call `bg.destroy()` when the element leaves the page. Color changes are interpolated in OKLab, and changing `speed` never makes the animation jump.

### Web component

```html
<script type="module">
  import '@plovatto/mare-animations/element'
</script>

<mare-gradient preset="nightfall" style="height: 100vh"></mare-gradient>
```

Every option is also an attribute in kebab-case (`pointer-strength="0.8"`). The style name is the `effect` attribute, and the instance is available as `element.mare`.

### React

```jsx
import { MareGradient } from '@plovatto/mare-animations/react'

export function Hero() {
  return <MareGradient preset="ocean" effect="silk" style={{ height: '100vh' }} />
}
```

The component accepts every option as a prop, takes the style name as `effect` (`style` is the CSS prop), applies prop changes with a transition and exposes the `Mare` instance through `ref`. It needs React 19.

## Options

| Option                                                 | Default              | Description                                                                               |
| ------------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------- |
| `preset`                                               | none                 | One of the presets below                                                                  |
| `style`                                                | `'silk'`             | `silk`, `mesh`, `aurora`, `liquid`, `lines`, `blobs`, `waves`, `dunes`, `flow`, `ribbons` |
| `colors`                                               | 5 colors             | 1 to 6 hex colors, or one hex color to build a palette from                               |
| `harmony`                                              | none                 | Palette built from a single color: `analogous`, `complementary`, `triadic`, `monochrome`  |
| `background`                                           | `'#14061f'`          | Background color (fog, vignette, intro fade)                                              |
| `speed`                                                | `1`                  | Overall speed                                                                             |
| `flowSpeed`, `waveSpeed`, `colorSpeed`                 | `1`, `1`, `0`        | Speed of the shape, the waves and the color cycling                                       |
| `drift`, `direction`                                   | `0`, `0`             | Constant drift and its angle in degrees                                                   |
| `scale`                                                | `1`                  | Pattern size                                                                              |
| `amplitude`                                            | `1`                  | Depth of the folds                                                                        |
| `warp`                                                 | `1`                  | Field distortion                                                                          |
| `sheen`, `lightAngle`                                  | `0.6`, `125`         | Highlight strength and light direction in degrees                                         |
| `tilt`                                                 | `0.3`                | 3D perspective (0 to 0.75)                                                                |
| `grain`, `vignette`                                    | `0.22`               | Film grain and vignette                                                                   |
| `saturation`, `brightness`                             | `1`                  | Final adjustments                                                                         |
| `pointer`                                              | `'lens'`             | Pointer effect: `lens`, `swirl`, `ripple`, `none`                                         |
| `pointerStrength`, `pointerRadius`, `pointerSmoothing` | `0.6`, `0.35`, `0.5` | Pointer effect tuning                                                                     |
| `ripples`                                              | `0.6`                | Strength of `splash()` ripples                                                            |
| `parallax`, `scrollSpeed`                              | `0`                  | Scroll parallax and scroll-driven motion                                                  |
| `seed`                                                 | `0`                  | Changes the composition                                                                   |
| `quality`                                              | `'auto'`             | `auto` lowers the internal resolution to hold the frame rate; `low`, `medium`, `high`     |
| `fps`                                                  | `0`                  | Frame rate cap (0 means the display rate)                                                 |
| `resolution`, `maxPixelRatio`                          | `1`, `1.5`           | Device pixel ratio multiplier and cap                                                     |
| `transition`, `easing`                                 | `1200`, `'smooth'`   | Default duration (ms) and easing of `set()`                                               |
| `reducedMotion`                                        | `'respect'`          | Slows the animation down for people who ask for reduced motion                            |
| `autoplay`                                             | `true`               | Starts playing as soon as it is created                                                   |

Presets: `silk`, `ocean`, `aurora`, `dusk`, `pearl`, `pastel`, `neon`, `mint`, `lava`, `chrome`, `midnight`, `orchid`, `tide`, `nightfall`, `amber`, `dawn`, `breeze`, `lagoon`, `glow`.

## Methods

`set(options, { duration, easing })` · `preset(name, transition?)` · `cycle(items, { interval })` · `pulse(strength?)` · `splash(x?, y?, strength?)` · `play()` · `pause()` · `snapshot(type?)` → `Promise<Blob | null>` · `toJSON()` · `resize()` · `destroy()`

The package also exports `presets`, `defaults`, `easings`, `paletteFrom`, `hexToOklab` and `oklabToHex`.

## How it works

- Most styles draw everything in a fragment shader over a single triangle, so there are no facets.
- `dunes` is a real displaced mesh: Perlin relief, simplex color layers and animated grain, framed from the canvas size in CSS pixels so it looks the same at any pixel ratio.
- The animation pauses off screen and in hidden tabs, recovers from a lost WebGL context and dithers the output against banding.

## Development

```bash
npm install
npm run dev
```

Then open `http://localhost:5173/demo/`. Checks: `npm run format:check`, `lint`, `typecheck`, `test`, `check:dead`, `check:dupes`, `check:arch` and `build`.

## License

MIT
