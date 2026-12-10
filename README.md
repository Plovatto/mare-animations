# Maré

Fundos animados em WebGL: seda 3D, mesh gradient e aurora. Um arquivo ES module, zero dependências, cerca de 9 KB com gzip.

## Uso

```html
<canvas id="bg" style="position:fixed; inset:0; width:100%; height:100%; z-index:-1"></canvas>

<script type="module">
  import { Mare } from './mare.js'

  const bg = new Mare('#bg', { preset: 'seda' })

  // transição suave (cores interpoladas em OKLab)
  bg.set({ colors: ['#0a3d91', '#4dd0e1', '#d6fbff'] })
  bg.preset('aurora', { duration: 2000 })

  // ao desmontar (React/Vue)
  bg.destroy()
</script>
```

### React

```jsx
import { useEffect, useRef } from 'react'
import { Mare } from './mare.js'

export function Fundo(props) {
  const ref = useRef(null)
  const inst = useRef(null)
  useEffect(() => {
    inst.current = new Mare(ref.current, props)
    return () => inst.current.destroy()
  }, [])
  useEffect(() => {
    inst.current?.set(props)
  }, [JSON.stringify(props)])
  return (
    <canvas
      ref={ref}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: -1 }}
    />
  )
}
```

## Opções

| Opção                      | Padrão      | Descrição                                                                   |
| -------------------------- | ----------- | --------------------------------------------------------------------------- |
| `preset`                   | —           | `seda`, `oceano`, `aurora`, `crepusculo`, `pastel`, `neon`, `menta`, `lava` |
| `style`                    | `"silk"`    | `silk`, `mesh` ou `aurora`                                                  |
| `colors`                   | 5 cores     | 1 a 6 cores hex                                                             |
| `background`               | `"#14061f"` | cor de fundo (névoa, vinheta, céu da aurora)                                |
| `speed`                    | `1`         | velocidade (mudar não causa salto)                                          |
| `scale`                    | `1`         | tamanho do padrão                                                           |
| `amplitude`                | `1`         | profundidade das dobras                                                     |
| `warp`                     | `1`         | torção do campo (fluidez)                                                   |
| `sheen`                    | `0.6`       | brilho de cetim                                                             |
| `tilt`                     | `0.3`       | perspectiva 3D (0–0.75)                                                     |
| `grain`                    | `0.3`       | granulado                                                                   |
| `vignette`                 | `0.25`      | vinheta                                                                     |
| `mouse`                    | `0.6`       | força da lente do cursor (0 desliga)                                        |
| `saturation`, `brightness` | `1`         | ajustes finais                                                              |
| `parallax`                 | `0`         | deslocamento com o scroll                                                   |
| `seed`                     | `0`         | muda a composição                                                           |
| `resolution`               | `1`         | multiplicador do devicePixelRatio (limite 2)                                |
| `adaptive`                 | `true`      | reduz a resolução interna para manter 60fps                                 |
| `transition`               | `1200`      | duração padrão de `set()` em ms                                             |
| `reducedMotion`            | `"respect"` | anima a 15% para quem pede menos movimento                                  |

## Métodos

`set(opções, { duration })` · `preset(nome, { duration })` · `play()` · `pause()` · `snapshot(tipo?)` → `Promise<Blob>` · `toJSON()` · `resize()` · `destroy()`

Também exporta `presets`, `defaults`, `hexToOklab` e `oklabToHex`.

## Como funciona

- Um único triângulo cobre a tela e todo o desenho acontece no fragment shader. Sem malha, então não aparecem facetas.
- Seda: campo de altura com ondas e ruído gradiente torcido (domain warping). A normal sai por diferenças finitas, com luz difusa, especular, fresnel e sombra nos vales.
- Mesh: seis manchas móveis com peso gaussiano, misturadas em OKLab.
- Aurora: duas camadas de cortinas com raios, cor que sobe pela cortina e estrelas.
- Pausa fora da tela e em abas ocultas, trata a perda de contexto WebGL e aplica dithering contra banding.

## Demo

```bash
npm run demo   # abre um servidor local
```

Depois acesse `http://localhost:5173/demo/`. A demo importa `../mare.js`, então precisa de um servidor (módulos ES não carregam via `file://`).
