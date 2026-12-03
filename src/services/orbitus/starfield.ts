import { lerp, prefersReducedMotion } from './motion'

export interface StarfieldOptions {
  /** px² por estrela: menor = mais estrelas. */
  density?: number
  /** Deslocamento máximo das estrelas mais próximas, em px. */
  parallax?: number
  /** Estrelas cadentes de tempos em tempos. */
  shooting?: boolean
  colors?: string[]
}

export interface StarfieldController {
  burst(count?: number): void
  destroy(): void
}

interface Star {
  x: number
  y: number
  z: number
  r: number
  a: number
  p: number
  s: number
  c: string
}

interface Shooter {
  x: number
  y: number
  vx: number
  vy: number
  life: number
}

/** Céu estrelado em canvas, do tamanho do elemento pai, com parallax pelo mouse e pela rolagem. */
export function starfield(canvas: HTMLCanvasElement, opts: StarfieldOptions = {}): StarfieldController {
  const ctx = canvas.getContext('2d')
  const parent = canvas.parentElement
  if (!ctx || !parent) return { burst: () => {}, destroy: () => {} }

  const reduce = prefersReducedMotion()
  const colors = opts.colors ?? ['#ffffff', '#ffffff', '#ffffff', '#c9c2ff', '#9ff3ee', '#ffd98a']
  const density = opts.density ?? 5200
  const parallax = opts.parallax ?? 28
  let stars: Star[] = []
  const shooters: Shooter[] = []
  let w = 0
  let h = 0
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  let scrollY = 0
  let alive = true
  let raf = 0
  let nextShoot = 1500
  let last = performance.now()
  const timers: number[] = []

  function build() {
    const r = parent!.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = Math.max(1, r.width)
    h = Math.max(1, r.height)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    canvas.style.width = `${w}px`
    canvas.style.height = `${h}px`
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
    const n = Math.round((w * h) / density)
    stars = Array.from({ length: n }, () => {
      const z = Math.pow(Math.random(), 1.6)
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        z,
        r: 0.35 + z * 1.5,
        a: 0.35 + z * 0.65,
        p: Math.random() * Math.PI * 2,
        s: 0.6 + Math.random() * 1.8,
        c: colors[Math.floor(Math.random() * colors.length)],
      }
    })
    if (reduce) draw(0)
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    mouse.x = (e.clientX - r.left) / (r.width || 1) - 0.5
    mouse.y = (e.clientY - r.top) / (r.height || 1) - 0.5
  }
  const onScroll = () => {
    scrollY = window.scrollY || 0
  }

  function shoot() {
    const fromLeft = Math.random() < 0.5
    shooters.push({
      x: fromLeft ? Math.random() * w * 0.5 : w * 0.5 + Math.random() * w * 0.5,
      y: Math.random() * h * 0.45,
      vx: (fromLeft ? 1 : -1) * (7 + Math.random() * 5),
      vy: 2.6 + Math.random() * 2.4,
      life: 1,
    })
  }

  function draw(dt: number) {
    const c = ctx!
    c.clearRect(0, 0, w, h)
    mouse.sx = lerp(mouse.sx, mouse.x, 0.05)
    mouse.sy = lerp(mouse.sy, mouse.y, 0.05)
    const time = performance.now() / 1000
    for (const s of stars) {
      const ox = -mouse.sx * parallax * s.z
      const oy = -mouse.sy * parallax * s.z - scrollY * 0.08 * s.z
      let x = (s.x + ox) % w
      if (x < 0) x += w
      let y = (s.y + oy) % h
      if (y < 0) y += h
      const tw = reduce ? 1 : 0.65 + 0.35 * Math.sin(time * s.s + s.p)
      c.globalAlpha = s.a * tw
      c.fillStyle = s.c
      c.beginPath()
      c.arc(x, y, s.r, 0, Math.PI * 2)
      c.fill()
      if (s.z > 0.92) {
        c.globalAlpha = 0.18 * tw
        c.fillRect(x - s.r * 4, y - 0.4, s.r * 8, 0.8)
        c.fillRect(x - 0.4, y - s.r * 4, 0.8, s.r * 8)
      }
    }
    c.globalAlpha = 1
    for (let j = shooters.length - 1; j >= 0; j--) {
      const m = shooters[j]
      m.x += m.vx
      m.y += m.vy
      m.life -= 0.012 * (dt / 16 || 1)
      const g = c.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14)
      g.addColorStop(0, `rgba(255,255,255,${Math.max(0, m.life)})`)
      g.addColorStop(1, 'rgba(108,92,231,0)')
      c.strokeStyle = g
      c.lineWidth = 1.6
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(m.x, m.y)
      c.lineTo(m.x - m.vx * 14, m.y - m.vy * 14)
      c.stroke()
      if (m.life <= 0 || m.x < -200 || m.x > w + 200 || m.y > h + 200) shooters.splice(j, 1)
    }
  }

  function loop(now: number) {
    if (!alive) return
    const dt = now - last
    last = now
    if (opts.shooting !== false) {
      nextShoot -= dt
      if (nextShoot <= 0) {
        shoot()
        nextShoot = 2600 + Math.random() * 4200
      }
    }
    draw(dt)
    raf = requestAnimationFrame(loop)
  }

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(build) : null
  if (ro) ro.observe(parent)
  else window.addEventListener('resize', build)
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('scroll', onScroll, { passive: true })
  build()
  if (!reduce) raf = requestAnimationFrame(loop)

  return {
    burst(count = 3) {
      if (reduce) return
      for (let i = 0; i < count; i++) timers.push(window.setTimeout(shoot, i * 160))
    },
    destroy() {
      alive = false
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
      if (ro) ro.disconnect()
      else window.removeEventListener('resize', build)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
    },
  }
}
