<script setup>
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMapStore } from '../stores/map'
import { formatDistance, walkingMinutes } from '../lib/geo'
import { askCompassPermission } from '../composables/useHeading'
import MapCanvas from '../components/MapCanvas.vue'
import RouteSteps from '../components/RouteSteps.vue'
import StartStatus from '../components/StartStatus.vue'
import LoadState from '../components/LoadState.vue'
import AppIcon from '../components/ui/AppIcon.vue'
// Loaded only when navigation starts (MapLibre is large).
const LiveNavigation = defineAsyncComponent(() => import('../components/nav/LiveNavigation.vue'))

const map = useMapStore()
const route = useRoute()
const router = useRouter()

onMounted(() => map.initLocation())

const buildingId = computed(() => route.params.buildingId)
const building = computed(() => map.buildingById.get(buildingId.value))
const roomInfo = computed(() => (route.query.room ? map.findRoom(route.query.room) : null))
const result = computed(() => (map.status === 'ready' ? map.routeTo(buildingId.value) : null))
const ok = computed(() => result.value && !result.value.error)

// Named points (QR codes) visitors can pick as a start.
const namedPoints = computed(() => map.nodes.filter((n) => n.code).sort((a, b) => (a.label || a.code).localeCompare(b.label || b.code)))

// ---- Choosing a start by tapping the map ----
const picking = ref(route.query.pick === '1') // from the location sheet: "Choose my start on the map"
const needsStart = computed(() => result.value?.error === 'no-start')
function onMapClick(p) {
  if (picking.value || needsStart.value) {
    map.setManualStart(p)
    picking.value = false
  }
}

// ---- Live navigation (full screen, components/nav/LiveNavigation.vue) ----
const navigating = ref(false)
const liveGps = computed(() => (map.gps && !map.offCampus ? map.gps : null))

async function startNavigation() {
  askCompassPermission() // iPhone: must be asked inside this tap
  // No location yet (or it's off): ask with an explanation instead of waiting silently.
  const how = await map.askLocation()
  if (how === 'cancel') return
  if (how === 'pick') return (picking.value = true)
  await nextTick()
  if (!ok.value) return
  if (liveGps.value && map.start?.source !== 'gps') map.useLiveGps() // follow the phone, not the old start
  navigating.value = true
}
async function useMyLocation() {
  const how = await map.askLocation({ allowChosenStart: false })
  if (how === 'pick') picking.value = true
  else if (how === 'gps') map.useLiveGps()
}
function back() {
  if (window.history.length > 1) router.back()
  else router.push({ name: 'place', params: { buildingId: buildingId.value } })
}
function stopNavigation() {
  navigating.value = false
}

const arrivedQuery = computed(() => (route.query.room ? { room: route.query.room } : {}))
function arrive() {
  navigating.value = false
  router.replace({ name: 'arrived', params: { buildingId: buildingId.value }, query: arrivedQuery.value })
}

// "Start navigation" on the destination page opens this page with ?go=1 (location already sorted there).
let autoStarted = false
watch(
  () => map.status === 'ready',
  (ready) => {
    if (ready && route.query.go === '1' && !autoStarted && !navigating.value) {
      autoStarted = true
      startNavigation()
    }
  },
  { immediate: true },
)
</script>

<template>
  <main class="flex h-dvh flex-col bg-canvas font-sans text-ink">
    <div class="relative h-[45dvh] shrink-0">
      <MapCanvas
        :buildings="map.buildings"
        visitor
        :extra-points="map.nodes"
        :user-pos="map.gps"
        :start-point="map.start && map.start.source !== 'gps' ? map.start.point : null"
        :route="ok ? result.points : []"
        :highlight-id="buildingId"
        @map-click="onMapClick"
      />
      <button
        type="button"
        class="absolute top-[max(1rem,env(safe-area-inset-top))] left-4 z-[1000] flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-md ring-1 ring-line"
        aria-label="Back"
        @click="back"
      >
        <AppIcon name="chevron-left" />
      </button>

      <div
        v-if="picking || needsStart"
        class="pointer-events-none absolute inset-x-3 bottom-6 z-[1000] flex items-center justify-center gap-2 rounded-xl bg-ink/85 p-2.5 text-center text-sm font-medium text-white"
        role="status"
      >
        <AppIcon name="pin" :size="16" /> Tap the map where you are now
      </div>
    </div>

    <section class="relative z-[1000] -mt-4 flex-1 overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(15,23,42,0.08)]">
      <LoadState v-if="!building" :not-found="map.status === 'ready'" what="building" class="!min-h-0 py-6" />

      <template v-else>
        <p class="text-xs font-medium tracking-wide text-ink-muted uppercase">Directions to</p>
        <h1 class="text-xl font-semibold tracking-tight">{{ building.name }}</h1>
        <p v-if="roomInfo" class="text-sm text-ink-soft">
          {{ roomInfo.room.name }} is on the <span class="font-medium text-ink">{{ roomInfo.floor.label }}</span>
        </p>

        <div class="mt-3 flex items-center gap-2">
          <div class="min-w-0 flex-1"><StartStatus /></div>
          <button v-if="!needsStart" type="button" class="h-8 shrink-0 rounded-full px-2 text-xs font-semibold text-primary-600 hover:bg-primary-50" @click="picking = !picking">
            {{ picking ? 'Cancel' : 'Change start' }}
          </button>
        </div>

        <!-- No start yet -->
        <div v-if="needsStart" class="mt-4 space-y-2">
          <button type="button" class="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 font-semibold text-white active:bg-primary-700" @click="useMyLocation">
            <AppIcon name="locate" :size="18" /> Use my location
          </button>
          <p class="text-center text-sm text-ink-muted">or tap the map where you are now</p>
          <select
            v-if="namedPoints.length"
            class="h-11 w-full rounded-xl border border-line bg-surface px-3 text-base"
            aria-label="Choose a starting point"
            @change="map.setFromCode($event.target.value || null)"
          >
            <option value="">Or choose a starting point…</option>
            <option v-for="n in namedPoints" :key="n.id" :value="n.code">{{ n.label || n.code }}</option>
          </select>
        </div>

        <!-- A start exists but no route could be made -->
        <div v-else-if="result?.error" class="mt-4 rounded-xl bg-warning-50 p-4 text-sm ring-1 ring-warning-600/20" role="alert">
          <p class="font-semibold">We couldn't make a route from here</p>
          <p class="mt-0.5 text-ink-soft">{{ result.error }}</p>
          <button type="button" class="mt-3 font-semibold text-primary-600" @click="picking = true">Choose a different start</button>
        </div>

        <template v-else-if="ok">
          <div class="mt-4 flex items-baseline gap-3">
            <span class="text-2xl font-semibold tabular-nums">{{ walkingMinutes(result.distance) }} min</span>
            <span class="text-ink-muted tabular-nums">{{ formatDistance(result.distance) }} walk</span>
          </div>
          <p v-if="result.direct" class="mt-2 rounded-xl bg-warning-50 p-3 text-xs text-ink-soft ring-1 ring-warning-600/20">
            Showing a straight line, not a walkway route. {{ result.reason }}
          </p>
          <div class="mt-4">
            <RouteSteps :steps="result.steps" />
          </div>
          <button type="button" class="mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 text-lg font-semibold text-white shadow-md active:bg-primary-700" @click="startNavigation">
            <AppIcon name="navigation" :size="20" /> Start navigation
          </button>
        </template>
      </template>
    </section>

    <LiveNavigation v-if="navigating && ok" :building-id="buildingId" @end="stopNavigation" @arrived="arrive" />
  </main>
</template>
