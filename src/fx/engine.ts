/**
 * 页面内"窜天猴"动效引擎。
 * 固定从屏幕左下角 (24, H-24) 发射，不检测、不避让站点悬浮元素。
 */

import type { FxStyle } from '../shared/types'

const RISE_MS = 620
const BURST_MS = 660
const PARTICLE_COUNT = 48
const SPARK_COUNT = 24
const GRAVITY = 260

const BRAND_COLORS = ['#FF6B2C', '#FFC53D', '#FF824F', '#FFF1E6']

const ROCKET_COLORS: Record<FxStyle, string> = {
  rocket: '#FF6B2C',
  circle: '#63b4f7',
  heart: '#ff4d79',
  star: '#ffd54f',
}

const STYLE_PALETTE: Record<FxStyle, string[]> = {
  rocket: BRAND_COLORS,
  circle: ['#63b4f7', '#42a5f5', '#9bd0ff'],
  heart: ['#ff4d79', '#ff7a9c', '#ffd1dd'],
  star: ['#ffd54f', '#ffe082', '#FFC53D'],
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  gravity: number
  drag: number
}

interface LaunchState {
  startAt: number
  x0: number
  y0: number
  x1: number
  y1: number
  exploded: boolean
  explodeAt: number
  particles: Particle[]
  ring: number
  color?: string
  style: FxStyle
}

export interface LaunchOptions {
  reducedMotion?: boolean
  color?: string
  onDone?: () => void
  delayMs?: number
  /** 爆炸落点：auto 为左上近处，upper-right 为屏幕右上方随机 */
  aim?: 'auto' | 'upper-right'
  /** 爆炸造型，默认窜天猴 */
  style?: FxStyle
}

interface Layer {
  host: HTMLElement
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  root: ShadowRoot
}

let layer: Layer | null = null
let states: LaunchState[] = []
let raf = 0
let lastFrame = 0

function ensureLayer(): Layer | null {
  if (layer) return layer
  try {
    const host = document.createElement('div')
    host.setAttribute('aria-hidden', 'true')
    host.style.cssText =
      'all: initial; position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; z-index: 2147483646; pointer-events: none;'
    const root = host.attachShadow({ mode: 'closed' })
    const canvas = document.createElement('canvas')
    canvas.style.cssText =
      'position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; pointer-events: none;'
    root.appendChild(canvas)
    document.documentElement.appendChild(host)
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      host.remove()
      return null
    }
    layer = { host, canvas, ctx, root }
    resize()
    window.addEventListener('resize', resize, { passive: true })
    return layer
  } catch {
    return null
  }
}

function resize(): void {
  if (!layer) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(1, window.innerWidth)
  const height = Math.max(1, window.innerHeight)
  layer.canvas.width = Math.round(width * dpr)
  layer.canvas.height = Math.round(height * dpr)
  layer.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function destroyLayer(): void {
  if (!layer) return
  window.removeEventListener('resize', resize)
  layer.host.remove()
  layer = null
  states = []
  lastFrame = 0
  if (raf) cancelAnimationFrame(raf)
  raf = 0
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function spawnExplosion(state: LaunchState): void {
  const palette = state.color ? [state.color, ...STYLE_PALETTE[state.style]] : STYLE_PALETTE[state.style]
  const push = (vx: number, vy: number, maxLife: number, size: number, color: string, gravity: number): void => {
    state.particles.push({
      x: state.x1,
      y: state.y1,
      vx,
      vy,
      life: 0,
      maxLife,
      size,
      color,
      gravity,
      drag: 0.95,
    })
  }

  switch (state.style) {
    case 'circle': {
      const count = 72
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count
        const speed = 150 + Math.random() * 50
        push(Math.cos(angle) * speed, Math.sin(angle) * speed, 680 + Math.random() * 140, 2.4, pick(palette), 30)
      }
      break
    }
    case 'heart': {
      for (let deg = 0; deg < 360; deg += 3) {
        const rad = (deg * Math.PI) / 180
        const hx = 16 * Math.pow(Math.sin(rad), 3)
        const hy = -(13 * Math.cos(rad) - 5 * Math.cos(2 * rad) - 2 * Math.cos(3 * rad) - Math.cos(4 * rad))
        const scale = 13
        push(
          hx * scale + (Math.random() - 0.5) * 12,
          hy * scale + (Math.random() - 0.5) * 12,
          720 + Math.random() * 140,
          2.3,
          pick(palette),
          30,
        )
      }
      break
    }
    case 'star': {
      const rays = 5
      for (let r = 0; r < rays; r++) {
        const angle = (Math.PI * 2 * r) / rays - Math.PI / 2
        for (let i = 0; i < 16; i++) {
          const speed = 60 + i * 12
          push(
            Math.cos(angle) * speed + (Math.random() - 0.5) * 24,
            Math.sin(angle) * speed + (Math.random() - 0.5) * 24,
            600 + Math.random() * 120,
            2.4,
            pick(palette),
            40,
          )
        }
      }
      break
    }
    default: {
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = 90 + Math.random() * 190
        state.particles.push({
          x: state.x1,
          y: state.y1,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 520 + Math.random() * 220,
          size: 1.6 + Math.random() * 2.2,
          color: pick(palette),
          gravity: GRAVITY,
          drag: 0.94,
        })
      }
      for (let i = 0; i < SPARK_COUNT; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = 280 + Math.random() * 220
        state.particles.push({
          x: state.x1,
          y: state.y1,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 320 + Math.random() * 200,
          size: 1 + Math.random() * 1.4,
          color: '#FFE9C7',
          gravity: 420,
          drag: 0.9,
        })
      }
    }
  }
  state.ring = 0
}

function drawRocket(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 18)
  glow.addColorStop(0, 'rgba(255, 197, 61, 0.95)')
  glow.addColorStop(0.45, 'rgba(255, 107, 44, 0.55)')
  glow.addColorStop(1, 'rgba(255, 107, 44, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, 18, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x - 2, y - 7, 4, 12, 2)
  ctx.fill()

  ctx.fillStyle = '#FFF1E6'
  ctx.beginPath()
  ctx.arc(x, y + 1, 1.4, 0, Math.PI * 2)
  ctx.fill()
}

function frame(now: number): void {
  raf = 0
  if (!layer) return
  const ctx = layer.ctx
  const dt = Math.min(32, lastFrame ? now - lastFrame : 16)
  lastFrame = now
  const width = window.innerWidth
  const height = window.innerHeight
  ctx.clearRect(0, 0, width, height)

  const finished: LaunchState[] = []

  for (const state of states) {
    const elapsed = now - state.startAt
    if (elapsed < 0) continue
    const color = state.color ?? '#FF6B2C'

    if (!state.exploded) {
      const progress = Math.min(1, elapsed / RISE_MS)
      const eased = 1 - Math.pow(1 - progress, 1.7)
      const x = lerp(state.x0, state.x1, eased)
      const y = lerp(state.y0, state.y1, eased)
      const sway = Math.sin(progress * Math.PI * 2.4) * 3

      drawRocket(ctx, x + sway, y, color)

      for (let i = 0; i < 2; i++) {
        state.particles.push({
          x: x + sway + (Math.random() - 0.5) * 4,
          y: y + 8,
          vx: (Math.random() - 0.5) * 24,
          vy: 40 + Math.random() * 40,
          life: 0,
          maxLife: 260 + Math.random() * 180,
          size: 0.8 + Math.random() * 1.6,
          color: Math.random() > 0.5 ? '#FFC53D' : '#FF824F',
          gravity: 80,
          drag: 0.96,
        })
      }

      if (progress >= 1) {
        state.exploded = true
        state.explodeAt = now
        spawnExplosion(state)
      }
    } else {
      if (state.ring >= 0 && state.ring < 1 && (state.style === 'rocket' || state.style === 'circle')) {
        state.ring = Math.min(1, (now - state.explodeAt) / 420)
        const radius = 6 + state.ring * 54
        const rgb = state.style === 'circle' ? '99, 180, 247' : '255, 197, 61'
        ctx.strokeStyle = `rgba(${rgb}, ${0.55 * (1 - state.ring)})`
        ctx.lineWidth = 2.4 * (1 - state.ring) + 0.6
        ctx.beginPath()
        ctx.arc(state.x1, state.y1, radius, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    let alive = false
    for (const particle of state.particles) {
      particle.life += dt
      if (particle.life >= particle.maxLife) continue
      alive = true
      particle.vy += (particle.gravity * dt) / 1000
      const damping = Math.pow(particle.drag, dt / 16.7)
      particle.vx *= damping
      particle.vy *= damping
      particle.x += (particle.vx * dt) / 1000
      particle.y += (particle.vy * dt) / 1000

      const alpha = 1 - particle.life / particle.maxLife
      ctx.globalAlpha = Math.max(0, alpha)
      ctx.fillStyle = particle.color
      ctx.beginPath()
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    if (state.exploded && !alive && now - state.explodeAt > BURST_MS) {
      finished.push(state)
    }
  }

  if (finished.length > 0) {
    states = states.filter((s) => !finished.includes(s))
  }

  if (states.length > 0) {
    raf = requestAnimationFrame(frame)
  } else {
    lastFrame = 0
    destroyLayer()
  }
}

function startLoop(): void {
  if (!raf) raf = requestAnimationFrame(frame)
}

let activeGlows = 0

function staticGlow(color: string): void {
  const created = ensureLayer()
  if (!created) return
  const glow = document.createElement('div')
  glow.style.cssText = [
    'position: fixed',
    'left: 16px',
    'bottom: 16px',
    'width: 16px',
    'height: 16px',
    'border-radius: 50%',
    `background: radial-gradient(circle, ${color} 0%, rgba(255,107,44,.45) 45%, rgba(255,107,44,0) 70%)`,
    'pointer-events: none',
  ].join(';')
  created.root.appendChild(glow)
  activeGlows++
  const animation = glow.animate(
    [
      { opacity: 0, transform: 'scale(.6)' },
      { opacity: 1, transform: 'scale(1)', offset: 0.25 },
      { opacity: 0, transform: 'scale(1.25)' },
    ],
    { duration: 420, easing: 'ease-out', fill: 'forwards' },
  )
  animation.onfinish = () => {
    glow.remove()
    activeGlows = Math.max(0, activeGlows - 1)
    if (activeGlows === 0 && states.length === 0) destroyLayer()
  }
}

/** 播放一次窜天猴；返回是否真正播放 */
export function playLaunch(options: LaunchOptions = {}): boolean {
  if (options.reducedMotion) {
    staticGlow(options.color ?? '#FF6B2C')
    window.setTimeout(() => options.onDone?.(), 420 + (options.delayMs ?? 0))
    return true
  }

  const created = ensureLayer()
  if (!created) return false
  resize()

  const height = window.innerHeight
  const width = window.innerWidth
  const style: FxStyle = options.style ?? 'rocket'
  const startAt = performance.now() + (options.delayMs ?? 0)

  // 发射点固定左下角；落点按 aim 决定
  let x1: number
  let y1: number
  if (options.aim === 'upper-right') {
    x1 = Math.max(64, width - 56 - Math.random() * Math.min(180, width * 0.22))
    y1 = 64 + Math.random() * Math.min(120, height * 0.2)
  } else {
    x1 = 24 + Math.random() * Math.min(96, Math.max(24, width * 0.12))
    y1 = Math.max(72, height * 0.34 + Math.random() * 40)
  }

  states.push({
    startAt,
    x0: 24,
    y0: height - 24,
    x1,
    y1,
    exploded: false,
    explodeAt: 0,
    particles: [],
    ring: -1,
    color: options.color ?? ROCKET_COLORS[style],
    style,
  })

  startLoop()
  return true
}

/** 多脚本合并为连环炮，最多 3 枚，间隔 120ms */
export function playCombo(count: number, options: LaunchOptions = {}): void {
  if (count <= 0) return
  const total = Math.min(3, count)
  for (let i = 0; i < total; i++) {
    const isLast = i === total - 1
    window.setTimeout(() => {
      playLaunch({ ...options, delayMs: 0, onDone: isLast ? options.onDone : undefined })
    }, i * 120)
  }
}

/** 脚本报错时的「哑炮」：灰烟 + 短促下坠，与成功动效明显区分 */
export function playDud(options: { reducedMotion?: boolean; onDone?: () => void } = {}): boolean {
  if (options.reducedMotion) {
    staticGlow('#8A8A93')
    window.setTimeout(() => options.onDone?.(), 420)
    return true
  }
  const created = ensureLayer()
  if (!created) return false

  const wrap = document.createElement('div')
  wrap.style.cssText = 'position: fixed; left: 24px; bottom: 24px; width: 0; height: 0; pointer-events: none;'

  const rocket = document.createElement('div')
  rocket.style.cssText = [
    'position: absolute',
    'left: -2px',
    'bottom: 0',
    'width: 4px',
    'height: 12px',
    'border-radius: 2px',
    'background: #6B6B78',
    'opacity: .9',
  ].join(';')

  const smoke = document.createElement('div')
  smoke.style.cssText = [
    'position: absolute',
    'left: -10px',
    'bottom: 0',
    'width: 20px',
    'height: 20px',
    'border-radius: 50%',
    'background: radial-gradient(circle, rgba(150,150,160,.55) 0%, rgba(120,120,130,0) 70%)',
    'filter: blur(2px)',
    'opacity: 0',
  ].join(';')

  wrap.appendChild(smoke)
  wrap.appendChild(rocket)
  created.root.appendChild(wrap)

  const rise = rocket.animate(
    [
      { transform: 'translateY(0) scale(1)', opacity: 0.95 },
      { transform: 'translateY(-88px) scale(1)', opacity: 0.95, offset: 0.45 },
      { transform: 'translateY(-62px) scale(.9) rotate(18deg)', opacity: 0.7, offset: 0.68 },
      { transform: 'translateY(-6px) scale(.75)', opacity: 0 },
    ],
    { duration: 720, easing: 'ease-out', fill: 'forwards' },
  )
  smoke.animate(
    [
      { transform: 'translate(0, -80px) scale(.4)', opacity: 0 },
      { transform: 'translate(2px, -92px) scale(1)', opacity: 0.7, offset: 0.4 },
      { transform: 'translate(-4px, -60px) scale(1.6)', opacity: 0 },
    ],
    { duration: 900, easing: 'ease-out', fill: 'forwards' },
  )

  rise.onfinish = () => {
    wrap.remove()
    options.onDone?.()
    if (activeGlows === 0 && states.length === 0) destroyLayer()
  }
  return true
}
