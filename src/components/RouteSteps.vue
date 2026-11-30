<script setup>
import { formatDistance } from '../lib/geo'

defineProps({
  steps: { type: Array, required: true }, // [{ text, distance }]
})
</script>

<template>
  <!-- Start (green), turns (blue), destination (red): same colours as the map legend. -->
  <ol class="relative ml-3 border-l-2 border-primary-100">
    <li v-for="(step, i) in steps" :key="i" class="relative pb-4 pl-5 last:pb-0">
      <span
        class="absolute top-1 -left-[9px] h-4 w-4 rounded-full border-2 border-surface"
        :class="i === 0 ? 'bg-success-600' : i === steps.length - 1 ? 'bg-danger-600' : 'bg-primary-600'"
        aria-hidden="true"
      />
      <p class="font-medium text-ink">{{ step.text }}</p>
      <p v-if="step.distance" class="text-sm text-ink-muted">{{ formatDistance(step.distance) }}</p>
    </li>
  </ol>
</template>
