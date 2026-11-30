<script setup>
import { computed } from 'vue'
import { coverOf } from '../lib/photos'
import { categoryById } from '../lib/categories'
import { formatDistance } from '../lib/geo'
import AppIcon from './ui/AppIcon.vue'

const props = defineProps({
  building: { type: Object, required: true },
  distance: { type: Number, default: null }, // metres from the visitor, if known
})
defineEmits(['navigate', 'directions', 'close'])

const roomCount = computed(() => (props.building.floors ?? []).reduce((n, f) => n + (f.rooms?.length ?? 0), 0))
const floors = computed(() => props.building.floors?.length || 0)
const category = computed(() => categoryById[props.building.category])
</script>

<template>
  <article class="overflow-hidden rounded-2xl bg-surface shadow-xl ring-1 ring-line" :aria-label="building.name">
    <img v-if="coverOf(building)" :src="coverOf(building)" :alt="building.name" class="h-32 w-full object-cover" loading="lazy" />
    <div class="p-4">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p v-if="category" class="flex items-center gap-1 text-xs font-medium text-primary-700"><AppIcon :name="category.icon" :size="13" />{{ category.label }}</p>
          <h2 class="truncate text-lg font-semibold">{{ building.name }}</h2>
          <p class="text-sm text-ink-muted">
            {{ floors }} floor{{ floors === 1 ? '' : 's' }} · {{ roomCount }} room{{ roomCount === 1 ? '' : 's' }}
            <template v-if="distance != null"> · {{ formatDistance(Math.round(distance / 10) * 10) }} away</template>
          </p>
        </div>
        <button type="button" class="-mt-1 -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-canvas" aria-label="Close" @click="$emit('close')">
          <AppIcon name="x" :size="18" />
        </button>
      </div>
      <p v-if="building.description" class="mt-2 line-clamp-2 text-sm text-ink-soft">{{ building.description }}</p>
      <div class="mt-4 flex gap-2">
        <button type="button" class="flex h-12 items-center justify-center gap-1.5 rounded-xl px-4 font-semibold text-primary-600 ring-1 ring-line active:bg-canvas" @click="$emit('directions', building)">
          Details
        </button>
        <button type="button" class="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 font-semibold text-white active:bg-primary-700" @click="$emit('navigate', building)">
          <AppIcon name="navigation" :size="18" /> Start navigation
        </button>
      </div>
    </div>
  </article>
</template>
