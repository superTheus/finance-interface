// Pequenos efeitos de movimento da landing (e de qualquer tela que queira o mesmo clima espacial).
// Todos respeitam prefers-reduced-motion e devolvem uma função de limpeza.

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatBRL = (v: number) => brl.format(v)

type Cleanup = () => void

/** Conta de 0 até data-count (data-money, data-decimals, data-suffix). */
export function countUp(el: HTMLElement): void {
  const to = parseFloat(el.dataset.count ?? '0') || 0
  const money = el.hasAttribute('data-money')
  const dec = parseInt(el.dataset.decimals ?? '0', 10)
  const suffix = el.dataset.suffix ?? ''
  const fmt = (v: number) =>
    money
      ? formatBRL(v)
      : v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) +
        suffix
  if (prefersReducedMotion()) {
    el.textContent = fmt(to)
    return
  }
  const start = performance.now()
  const dur = 1400
  const step = (now: number) => {
    const t = clamp((now - start) / dur, 0, 1)
    el.textContent = fmt(to * (1 - Math.pow(1 - t, 3)))
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

/** Adiciona .is-in aos [data-reveal] (com data-delay) e conta os [data-count] quando aparecem. */
export function reveal(root: ParentNode = document): Cleanup {
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal], [data-count]'))
  const show = (n: HTMLElement) => {
    n.classList.add('is-in')
    if (n.hasAttribute('data-count')) countUp(n)
  }
  if (typeof IntersectionObserver !== 'function' || prefersReducedMotion()) {
    items.forEach(show)
    return () => {}
  }
  const timers: number[] = []
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return
        const n = en.target as HTMLElement
        timers.push(window.setTimeout(() => show(n), parseInt(n.dataset.delay ?? '0', 10)))
        io.unobserve(n)
      })
    },
    { threshold: 0.18, rootMargin: '0px 0px -40px 0px' },
  )
  items.forEach((n) => io.observe(n))
  return () => {
    io.disconnect()
    timers.forEach(clearTimeout)
  }
}

/** Inclinação 3D + holofote que segue o cursor (define --rx, --ry, --mx, --my). */
export function tilt(el: HTMLElement, max = 7): Cleanup {
  if (prefersReducedMotion()) return () => {}
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
    if (e.pointerType === 'mouse') {
      el.style.setProperty('--ry', `${((px - 0.5) * max * 2).toFixed(2)}deg`)
      el.style.setProperty('--rx', `${((0.5 - py) * max * 2).toFixed(2)}deg`)
    }
  }
  const leave = () => {
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerleave', leave)
  return () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerleave', leave)
  }
}

/** Puxa o elemento alguns px na direção do cursor enquanto o mouse está sobre ele. */
export function magnetic(el: HTMLElement, strength = 0.25): Cleanup {
  if (prefersReducedMotion()) return () => {}
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - (r.left + r.width / 2)) * strength
    const y = (e.clientY - (r.top + r.height / 2)) * strength
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
  }
  const leave = () => {
    el.style.transform = ''
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerleave', leave)
  return () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerleave', leave)
  }
}

/** Chama fn uma vez quando el entra na tela. */
export function onceVisible(el: Element, fn: () => void, threshold = 0.3): Cleanup {
  if (typeof IntersectionObserver !== 'function') {
    fn()
    return () => {}
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect()
        fn()
      }
    },
    { threshold },
  )
  io.observe(el)
  return () => io.disconnect()
}
