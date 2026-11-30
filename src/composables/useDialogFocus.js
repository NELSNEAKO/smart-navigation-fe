// Keyboard and screen-reader friendly dialogs: when `open` turns true, move focus into the
// dialog (`el`); when it closes, give focus back to what had it before (e.g. the button that opened it).
// Tab stays inside the dialog while it's open.
import { nextTick, onBeforeUnmount, watch } from 'vue'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function useDialogFocus(open, el, { onEscape } = {}) {
  let before = null

  function onKey(e) {
    if (e.key === 'Escape' && onEscape) {
      e.preventDefault()
      onEscape()
      return
    }
    if (e.key !== 'Tab' || !el.value) return
    const items = [...el.value.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null)
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  watch(
    open,
    async (isOpen) => {
      if (isOpen) {
        before = document.activeElement
        window.addEventListener('keydown', onKey)
        await nextTick()
        el.value?.focus({ preventScroll: true })
      } else {
        window.removeEventListener('keydown', onKey)
        if (before && document.contains(before)) before.focus({ preventScroll: true })
        before = null
      }
    },
    { immediate: true },
  )
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
}
