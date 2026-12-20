<script lang="ts">
  import { paintPassenger } from '../passengerV3.mjs'
  import { drawCompanion } from './paint'
  import type { Visual } from './types'
  let { v }: { v: Visual } = $props()
  const id = '0x' + '9b02ad6f'.repeat(8)
  function paint(node: HTMLCanvasElement) {
    const g = node.getContext('2d')!
    g.setTransform(4, 0, 0, 4, 0, 0)
    g.clearRect(0, 0, 64, 64)
    g.save()
    g.translate(64, 0)
    g.scale(-1, 1)
    paintPassenger(g, id, 7)
    g.restore()
    if (v.tint) {
      g.globalCompositeOperation = 'source-atop'
      g.globalAlpha = 0.48
      g.fillStyle = v.tint
      g.fillRect(0, 0, 64, 64)
      g.globalAlpha = 1
      g.globalCompositeOperation = 'source-over'
    }
  }
  function friend(node: HTMLCanvasElement) {
    const g = node.getContext('2d')!
    g.setTransform(4, 0, 0, 4, 0, 0)
    g.clearRect(0, 0, 32, 32)
    if (v.companion) drawCompanion(g, v.companion)
  }
</script>

<div class="preview" role="img" aria-label="Illustrated preview of the transaction style">
  <svg viewBox="0 0 480 258" aria-hidden="true">
    <path fill="#8ddcdb" d="M0 0h480v258H0z" />
    <circle cx="354" cy="42" r="24" fill="#ffefa5" />
    <path
      fill="#d9f7eb"
      d="M192 45q5-9 19-8c7-25 46-21 48 0q14 0 21 8M368 71q3-6 18-8c6-15 26-19 36-4q14 0 24 12"
    />
    <path fill="#4e9395" d="M130 126L277 48l69 44 66-51 68 55v64H100z" />
    <path fill="#f2f4da" d="M232 72l45-24 36 23-27-8-7 6-11-7zM375 70l37-29 27 22-21-7-5 5-9-6z" />
    <path fill="#297b71" d="M140 113Q255 63 361 107q50-28 119-23v66H140" />
    {#each [[183, 66], [215, 80], [371, 86], [399, 50], [464, 33], [433, 73], [258, 90]] as [x, y], i}
      <g transform={'translate(' + x + ' ' + y + ')'} fill={i % 2 ? '#31665d' : '#24595e'}>
        <path d="M0 0l22 41h-7l15 24h-7l15 28h-76l15-28h-7l15-24h-7z" />
        <path fill="#98c37c" opacity=".36" d="M0 0l-22 41 19-8z" />
      </g>
    {/each}
    <path fill="#6da979" d="M125 136l110-25 153 22 92-11v82H125" />
    <path fill="#ebcb97" d="M0 0h149v155H0" />
    <path fill="#c18e70" d="M149 0l20 10v137l-20 8" />
    <path fill="#a7624c" d="M0 133h149v22H0" />
    <path fill="#244559" d="M0 43h60v77H0zM78 41h55v114H78z" />
    <path fill="#66b6b8" d="M0 50h53v63H0zM86 51h39v68H86z" />
    <path fill="#a2ddcd" d="M0 94l33-44h14L0 109zm86 1l32-44h7v15l-39 50z" />
    <path stroke="#244559" stroke-width="5" d="M22 45v73M0 78h57" />
    <path fill="#8f604d" d="M70 148h69v9H70z" /><rect
      fill="#ffc35e"
      x="91"
      y="91"
      width="4"
      height="17"
      rx="2"
    />
    <path fill="#322532" opacity=".15" d="M0 10h149v55L0 48" />
    {#each Array(8) as _, i}
      <path
        transform={'translate(' + i * 20 + ' 0)'}
        fill={i % 2 ? '#f16953' : '#fff0ce'}
        d="M0 0h20v31a10 10 0 0 1-20 0z"
      />
    {/each}
    <path fill="#455b61" d="M0 157h480v103H0z" />
    <path fill="#c0c2b9" d="M0 156h480v69H0z" /><path fill="#929b9d" d="M0 219h480v9H0z" />
    <path
      stroke="#9fa7a5"
      stroke-width="1.5"
      d="M54 156L0 219m165-63l-28 63m136-63l7 63m105-63l39 63M0 188h480"
    />
    <path stroke="#ebd596" stroke-width="5" stroke-dasharray="53 34" d="M0 249h480" />
    <g transform="translate(422,137)">
      <path fill="#405960" d="M-30 10h74v14h-74zM-22 24h59v14h-59z" />
      {#each [[0, 0], [-20, 7], [22, -5], [36, 4]] as [x, y], i}
        <circle cx={x} cy={y} r="17" fill={i % 2 ? '#438661' : '#77ae62'} />
        <circle cx={x - 3} cy={y - 4} r="4" fill={i % 2 ? '#ffdfa0' : '#ff9680'} />
      {/each}
      <path fill="#394e56" d="M-32 12h82v11h-82z" />
    </g>
    <ellipse cx={v.companion ? 314 : 240} cy="202" rx="53" ry="7" fill="#1d3840" opacity=".24" />
  </svg>
  <div
    class="walker"
    style:left={v.companion ? '65%' : '50%'}
    style:transform={'translateX(-50%) scale(' + (v.scale ?? 1) + ')'}
    style:filter={v.ring
      ? 'drop-shadow(0 0 3px ' + v.ring + ') drop-shadow(0 0 3px ' + v.ring + ')'
      : ''}
  >
    <canvas width="256" height="256" {@attach paint}></canvas>
    {#if v.label}<small>{v.label === 'size' ? '4' : '16.5'}</small>{/if}
  </div>
  {#if v.companion}
    {#each Array(v.companion.count) as _, i}
      <div
        class={{ pet: true, float: v.companion.motion === 'float' }}
        style:left={40 - i * 14 + '%'}
        style:width={16 - i * 1.5 + '%'}
      >
        <canvas width="128" height="128" style:animation-delay={-i * 0.23 + 's'} {@attach friend}
        ></canvas>
      </div>
    {/each}
  {/if}
</div>

<style>
  .preview {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    aspect-ratio: 480/258;
    width: 100%;
    border-radius: 10px;
    container-type: inline-size;
  }
  svg,
  canvas {
    width: 100%;
    display: block;
  }
  .walker,
  .pet {
    position: absolute;
    bottom: 18%;
    width: 31%;
    transform-origin: bottom center;
  }
  .walker canvas {
    animation: walk 0.56s ease-in-out infinite;
  }
  .pet {
    transform: translateX(-50%);
    bottom: 19%;
  }
  .pet:before {
    content: '';
    background: #20303445;
    bottom: 1%;
    left: 10%;
    width: 80%;
    height: 13%;
    border-radius: 50%;
    position: absolute;
  }
  .pet canvas {
    animation: waddle 0.55s ease-in-out infinite;
    transform-origin: 50% 80%;
  }
  .pet.float canvas {
    animation: float 2s ease-in-out infinite;
  }
  small {
    position: absolute;
    bottom: 95%;
    left: 50%;
    transform: translateX(-50%);
    background: #2e4153;
    color: white;
    border-radius: 5px;
    padding: 2px 6px;
    font-size: 3.3cqw;
  }
  @keyframes walk {
    50% {
      transform: translateY(-2%) rotate(1.5deg);
    }
  }
  @keyframes waddle {
    0%,
    100% {
      transform: rotate(-7deg);
    }
    25%,
    75% {
      transform: translateY(-6%);
    }
    50% {
      transform: rotate(7deg);
    }
  }
  @keyframes float {
    0%,
    100% {
      transform: translateY(-60%);
    }
    50% {
      transform: translateY(-80%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pet canvas,
    .walker canvas {
      animation: none;
    }
  }
</style>
