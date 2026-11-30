<script setup>
// Small banner while the device is offline. The service worker keeps the campus data,
// so visitors can still search and get routes; admins are told edits won't save yet.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useMapStore } from '../stores/map'
import AppIcon from './ui/AppIcon.vue'

const route = useRoute()
const map = useMapStore()
const offline = ref(typeof navigator !== 'undefined' && navigator.onLine === false)
const backOnline = ref(false)
let t = null

function update() {
  const was = offline.value
  offline.value = !navigator.onLine
  if (was && !offline.value) {
    // Back online: say so briefly and refresh the data.
    backOnline.value = true
    clearTimeout(t)
    t = setTimeout(() => (backOnline.value = false), 2500)
    map.load(true)
  }
}
onMounted(() => {
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', update)
  window.removeEventListener('offline', update)
  clearTimeout(t)
})

const isAdmin = computed(() => route.path.startsWith('/admin'))
const text = computed(() => {
  if (backOnline.value) return 'Back online'
  if (isAdmin.value) return 'You’re offline. Changes can’t be saved until you reconnect.'
  return map.status === 'ready' ? 'You’re offline. Showing the saved campus map.' : 'You’re offline. Connect once to load the campus map.'
})
</script>

<template>
  <Transition enter-from-class="-translate-y-full opacity-0" leave-to-class="-translate-y-full opacity-0" enter-active-class="transition duration-200" leave-active-class="transition duration-200">
    <div
      v-if="offline || backOnline"
      class="pointer-events-none fixed inset-x-0 top-0 z-[1600] flex justify-center px-4 pt-[max(0.5rem,env(safe-area-inset-top))]"
      role="status"
      aria-live="polite"
    >
      <p class="flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium shadow-xl" :class="backOnline ? 'bg-success-600 text-white' : 'bg-ink text-white'">
        <AppIcon :name="backOnline ? 'check' : 'alert'" :size="16" />
        {{ text }}
      </p>
    </div>
  </Transition>
</template>
