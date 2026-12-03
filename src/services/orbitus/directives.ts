import type { Directive } from 'vue'
import { magnetic, tilt } from './motion'

type WithCleanup = HTMLElement & { __orbCleanup?: () => void }

/** v-tilt="6": inclinação 3D + holofote (graus máximos, padrão 7). */
export const vTilt: Directive<WithCleanup, number | undefined> = {
  mounted(el, binding) {
    el.__orbCleanup = tilt(el, binding.value ?? 7)
  },
  beforeUnmount(el) {
    el.__orbCleanup?.()
  },
}

/** v-magnetic="0.2": o elemento puxa em direção ao cursor (força, padrão 0.25). */
export const vMagnetic: Directive<WithCleanup, number | undefined> = {
  mounted(el, binding) {
    el.__orbCleanup = magnetic(el, binding.value ?? 0.25)
  },
  beforeUnmount(el) {
    el.__orbCleanup?.()
  },
}
