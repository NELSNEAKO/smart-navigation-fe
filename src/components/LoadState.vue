<script setup>
// Loading / error / not-found for visitor pages that need the campus data.
// Never a blank page or an endless "Loading…": after a few seconds it explains the wait,
// and on failure it says what happened and offers Try again.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useMapStore } from '../stores/map'
import AppIcon from './ui/AppIcon.vue'

defineProps({
  notFound: { type: Boolean, default: false }, // data loaded, but this place doesn't exist
  what: { type: String, default: 'place' },
})
const map = useMapStore()
const slow = ref(false)
let t = null
onMounted(() => (t = setTimeout(() => (slow.value = true), 5000)))
onBeforeUnmount(() => clearTimeout(t))
</script>

<template>
  <div class="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center" role="status" aria-live="polite">
    <template v-if="map.status === 'error'">
      <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-50 text-danger-600"><AppIcon name="alert" :size="26" /></span>
      <h1 class="mt-4 text-lg font-semibold">Couldn't load the campus map</h1>
      <p class="mt-1 max-w-xs text-sm text-ink-soft">Check your internet connection, then try again.</p>
      <button type="button" class="mt-5 h-11 rounded-xl bg-primary-600 px-5 font-semibold text-white active:bg-primary-700" @click="map.load(true)">Try again</button>
      <RouterLink to="/" class="mt-3 text-sm font-medium text-primary-600">Back to home</RouterLink>
    </template>

    <template v-else-if="notFound && map.status === 'ready'">
      <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-canvas text-ink-muted ring-1 ring-line"><AppIcon name="search" :size="26" /></span>
      <h1 class="mt-4 text-lg font-semibold">This {{ what }} isn't on the map anymore</h1>
      <p class="mt-1 max-w-xs text-sm text-ink-soft">It may have been renamed or removed. Search for it again from the home screen.</p>
      <RouterLink to="/" class="mt-5 flex h-11 items-center rounded-xl bg-primary-600 px-5 font-semibold text-white active:bg-primary-700">Search campus</RouterLink>
    </template>

    <template v-else>
      <AppIcon name="loader" :size="24" class="animate-spin text-primary-600 motion-reduce:animate-none" />
      <p class="mt-3 font-medium">Loading the campus map…</p>
      <p v-if="slow" class="mt-1 max-w-xs text-sm text-ink-muted">The server is waking up. The first visit can take up to a minute; after that it's instant.</p>
    </template>
  </div>
</template>
