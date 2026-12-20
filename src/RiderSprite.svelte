<script lang="ts">
  import { getContext } from 'svelte'
  import { paintPassenger } from './passengerV3.mjs'
  let { id, frame = 0, flip = false }: { id: string; frame?: number; flip?: boolean } = $props()
  const style = getContext<{ theme: string }>('street-style')
  function paint(canvas: HTMLCanvasElement) {
    const matrix = style.theme === 'Matrix'
    const g = canvas.getContext('2d')!
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.scale(canvas.width / 64, canvas.height / 64)
    paintPassenger(g, id, frame, matrix)
  }
</script>

<canvas aria-hidden="true" width="384" height="384" class={{ flip }} {@attach paint}></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .flip {
    transform: scaleX(-1);
  }
</style>
