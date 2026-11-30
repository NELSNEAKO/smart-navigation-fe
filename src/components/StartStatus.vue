<script setup>
// One-line status of where routes start from: QR point, a tapped point, GPS, or nothing yet.
import { computed } from 'vue'
import { useMapStore } from '../stores/map'

const map = useMapStore()

const status = computed(() => {
  const s = map.start
  if (s?.source === 'qr') return { tone: 'green', text: `Starting from ${s.label} (QR code)` }
  if (s?.source === 'manual') return { tone: 'green', text: 'Starting from the point you chose on the map' }
  if (s?.source === 'gps') {
    const acc = map.gps?.accuracy ? ` · ±${Math.round(map.gps.accuracy)} m` : ''
    if (map.offCampus) return { tone: 'amber', text: `You seem to be off campus${acc}. Tap the map to choose a start.` }
    return { tone: 'blue', text: `Using your GPS location${acc}` }
  }
  if (map.gpsError) return { tone: 'amber', text: map.gpsError, action: 'Fix' }
  if (map.locationPermission !== 'granted') return { tone: 'slate', text: 'Location is not turned on', action: 'Turn on' }
  return { tone: 'slate', text: 'Finding your location…' }
})

const canUseGps = computed(() => map.fromCode || map.manualStart)

const tones = {
  green: 'bg-success-50 text-ink ring-success-600/25',
  blue: 'bg-primary-50 text-primary-700 ring-primary-600/20',
  amber: 'bg-warning-50 text-ink ring-warning-600/30',
  slate: 'bg-surface text-ink-soft ring-line',
}
</script>

<template>
  <div class="flex min-h-8 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium shadow-xs ring-1" :class="tones[status.tone]" role="status">
    <span class="truncate">{{ status.text }}</span>
    <button v-if="canUseGps" type="button" class="ml-auto shrink-0 font-semibold text-primary-700 underline" @click="map.useLiveGps()">Use GPS</button>
    <button v-else-if="status.action" type="button" class="ml-auto shrink-0 font-semibold text-primary-700 underline" @click="map.askLocation({ allowChosenStart: false })">{{ status.action }}</button>
  </div>
</template>
