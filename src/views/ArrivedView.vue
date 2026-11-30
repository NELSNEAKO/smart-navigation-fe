<script setup>
// Arrival: confirm where they are, then help with the last step (which floor / room) and what's next.
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useMapStore } from '../stores/map'
import { coverOf, photosOf } from '../lib/photos'
import AppIcon from '../components/ui/AppIcon.vue'
import LoadState from '../components/LoadState.vue'
import RoomSheet from '../components/RoomSheet.vue'

const map = useMapStore()
const route = useRoute()

const building = computed(() => map.buildingById.get(route.params.buildingId))
const targetRoomId = computed(() => route.query.room || null)
const roomInfo = computed(() => (targetRoomId.value ? map.findRoom(targetRoomId.value) : null))
const typeLabel = { classroom: 'Classroom', office: 'Office', restroom: 'Restroom', lab: 'Laboratory' }

const openRoom = ref(null)
</script>

<template>
  <main class="mx-auto min-h-dvh max-w-xl bg-canvas px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] font-sans text-ink">
    <LoadState v-if="!building" :not-found="map.status === 'ready'" what="building" />

    <template v-else>
      <!-- Confirmation -->
      <section class="rounded-2xl bg-surface p-5 shadow-xs ring-1 ring-line" aria-live="polite">
        <div class="flex items-center gap-3">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-success-600 text-white"><AppIcon name="check" :size="26" /></span>
          <div class="min-w-0">
            <p class="text-sm font-medium text-success-600">You've arrived</p>
            <h1 class="truncate text-2xl font-semibold tracking-tight">{{ building.name }}</h1>
          </div>
        </div>

        <!-- The room they were going to: the last step -->
        <button
          v-if="roomInfo"
          type="button"
          class="mt-4 flex w-full items-center gap-3 rounded-xl bg-warning-50 p-3 text-left ring-1 ring-warning-600/20 active:bg-warning-50/70"
          @click="openRoom = roomInfo"
        >
          <AppIcon name="door" :size="22" class="shrink-0 text-warning-600" />
          <span class="min-w-0 flex-1 text-sm">
            <b class="font-semibold">{{ roomInfo.room.name }}</b> is on the <b class="font-semibold">{{ roomInfo.floor.label }}</b>.
            <span v-if="roomInfo.room.notes" class="block text-ink-soft">{{ roomInfo.room.notes }}</span>
          </span>
          <AppIcon name="chevron-right" :size="18" class="shrink-0 text-ink-muted" />
        </button>

        <img v-if="coverOf(building)" :src="coverOf(building)" :alt="building.name" class="mt-4 h-40 w-full rounded-xl object-cover" />
        <p v-if="building.description" class="mt-3 text-ink-soft">{{ building.description }}</p>
      </section>

      <!-- Inside -->
      <section class="mt-4 rounded-2xl bg-surface shadow-xs ring-1 ring-line">
        <h2 class="border-b border-line px-5 py-3 text-base font-semibold">Inside {{ building.name }}</h2>
        <p v-if="!building.floors?.length" class="px-5 py-4 text-sm text-ink-muted">No floors listed yet. Ask at the entrance or the front desk.</p>
        <div v-for="floor in building.floors" :key="floor.id" class="border-b border-line last:border-b-0">
          <p class="flex items-center gap-2 px-5 pt-3 pb-1 text-sm font-semibold text-ink-soft"><AppIcon name="layers" :size="15" class="text-ink-muted" />{{ floor.label }}</p>
          <ul class="pb-2">
            <li v-for="room in floor.rooms" :key="room.id">
              <button
                type="button"
                class="flex w-full items-center gap-3 px-5 py-2 text-left text-sm active:bg-canvas"
                :class="room.id === targetRoomId ? 'bg-warning-50 font-semibold' : ''"
                @click="openRoom = { room, floor }"
              >
                <img v-if="room.photoIds?.length" :src="photosOf(room)[0]" alt="" class="h-8 w-8 shrink-0 rounded-md object-cover" loading="lazy" />
                <span class="min-w-0 flex-1 truncate">{{ room.name }}</span>
                <span class="shrink-0 text-ink-muted">{{ typeLabel[room.type] }}</span>
                <AppIcon name="chevron-right" :size="16" class="shrink-0 text-ink-muted" />
              </button>
            </li>
            <li v-if="!floor.rooms?.length" class="px-5 py-2 text-sm text-ink-muted">No rooms listed.</li>
          </ul>
        </div>
      </section>

      <p class="mt-3 px-1 text-xs text-ink-muted">Rooms are described by the campus admin. Inside buildings, use the floor and the tips above.</p>

      <!-- What's next -->
      <div class="mt-6 grid gap-2">
        <RouterLink to="/" class="flex h-13 items-center justify-center gap-2 rounded-xl bg-primary-600 text-lg font-semibold text-white shadow-md active:bg-primary-700">
          <AppIcon name="search" :size="20" /> Find another place
        </RouterLink>
        <RouterLink to="/map" class="flex h-12 items-center justify-center gap-2 rounded-xl font-semibold text-primary-600 ring-1 ring-line active:bg-canvas">
          <AppIcon name="map" :size="18" /> View campus map
        </RouterLink>
      </div>

      <RoomSheet :room="openRoom?.room" :floor="openRoom?.floor" :building-name="building.name" @close="openRoom = null" />
    </template>
  </main>
</template>
