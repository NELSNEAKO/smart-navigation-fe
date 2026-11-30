<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useMapStore } from '../stores/map'
import { distanceBetween } from '../lib/geo'
import MapCanvas from '../components/MapCanvas.vue'
import SearchBar from '../components/SearchBar.vue'
import BuildingCard from '../components/BuildingCard.vue'
import StartStatus from '../components/StartStatus.vue'
import AppIcon from '../components/ui/AppIcon.vue'
import { askCompassPermission } from '../composables/useHeading'

const map = useMapStore()
const router = useRouter()
const selected = ref(null)

onMounted(() => map.initLocation())

const here = computed(() => map.start?.point ?? null)
const selectedDistance = computed(() => (selected.value && here.value ? distanceBetween(here.value, selected.value) : null))
const nextEvent = computed(() => map.events[0] ?? null)

function goDirections(b) {
  router.push({ name: 'place', params: { buildingId: b.id } })
}
async function goNavigate(b) {
  askCompassPermission() // iPhone: inside the tap
  const how = await map.askLocation()
  if (how === 'cancel') return
  router.push({ name: 'route', params: { buildingId: b.id }, query: how === 'pick' ? { pick: '1' } : { go: '1' } })
}

function formatWhen(iso) {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}
</script>

<template>
  <main class="relative h-dvh w-full overflow-hidden">
    <MapCanvas
      :buildings="map.buildings"
      visitor
      :extra-points="map.nodes"
      :user-pos="map.gps"
      :start-point="map.start && map.start.source !== 'gps' ? map.start.point : null"
      :highlight-id="selected?.id"
      @building-click="selected = $event"
      @map-click="selected = null"
    />

    <!-- Top: search + start status -->
    <div class="pointer-events-none absolute inset-x-0 top-0 z-[1000] space-y-2 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <div class="pointer-events-auto flex items-center gap-2">
        <RouterLink to="/" class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-md ring-1 ring-line" aria-label="Home">
          <AppIcon name="home" :size="20" />
        </RouterLink>
        <div class="min-w-0 flex-1"><SearchBar readonly @activate="router.push({ name: 'home' })" /></div>
      </div>
      <div class="pointer-events-auto">
        <StartStatus />
      </div>
    </div>

    <!-- Bottom sheet -->
    <div class="absolute inset-x-0 bottom-0 z-[1000] space-y-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div v-if="map.status === 'loading'" class="flex items-center gap-3 rounded-2xl bg-surface p-4 text-sm text-ink-soft shadow-xl ring-1 ring-line" role="status">
        <AppIcon name="loader" :size="18" class="shrink-0 animate-spin text-primary-600 motion-reduce:animate-none" />
        Loading the campus map… The first visit can take up to a minute while the server wakes up.
      </div>
      <div v-else-if="map.status === 'error'" class="rounded-2xl bg-surface p-4 text-sm shadow-xl ring-1 ring-line" role="alert">
        <p class="font-semibold text-danger-600">Couldn't load the campus map</p>
        <p class="text-ink-soft">Check your internet connection, then try again.</p>
        <button type="button" class="mt-3 h-10 rounded-lg bg-primary-600 px-4 font-semibold text-white active:bg-primary-700" @click="map.load(true)">Try again</button>
      </div>

      <BuildingCard
        v-if="selected"
        :building="selected"
        :distance="selectedDistance"
        @navigate="goNavigate"
        @directions="goDirections"
        @close="selected = null"
      />
      <template v-else>
        <button
          v-if="map.nearestBuilding && map.nearestBuilding.distance < 40"
          type="button"
          class="flex w-full items-center gap-2 rounded-2xl bg-surface p-3 text-left text-sm shadow-xl ring-1 ring-line"
          @click="selected = map.nearestBuilding.item"
        >
          <AppIcon name="pin" :size="18" class="shrink-0 text-primary-600" />
          <span class="flex-1">You're near <span class="font-semibold">{{ map.nearestBuilding.item.name }}</span></span>
          <AppIcon name="chevron-right" :size="16" class="text-ink-muted" />
        </button>
        <div v-if="nextEvent" class="flex gap-3 rounded-2xl bg-surface p-4 shadow-xl ring-1 ring-line">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-600"><AppIcon name="calendar" :size="20" /></span>
          <div class="min-w-0">
            <p class="font-semibold">{{ nextEvent.title }}</p>
            <p class="text-sm text-ink-muted">{{ formatWhen(nextEvent.startsAt) }}</p>
            <p v-if="nextEvent.body" class="mt-1 line-clamp-2 text-sm text-ink-soft">{{ nextEvent.body }}</p>
          </div>
        </div>
      </template>
    </div>
  </main>
</template>
