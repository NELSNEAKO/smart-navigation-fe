<script setup>
// 1–5 stars. Read-only display by default; with `input` it's a radio group (tap or arrow keys).
import { computed } from 'vue'
import AppIcon from './ui/AppIcon.vue'

const model = defineModel({ type: Number, default: 0 })
const props = defineProps({
  input: { type: Boolean, default: false },
  size: { type: Number, default: 16 },
  label: { type: String, default: 'Rating' },
})
const LABELS = ['', 'Bad', 'Not great', 'Okay', 'Good', 'Excellent']
const word = computed(() => LABELS[model.value] || '')

function onKey(e, n) {
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault()
    model.value = Math.min(5, (model.value || 0) + 1)
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    model.value = Math.max(1, (model.value || n) - 1)
  }
}
</script>

<template>
  <!-- Display -->
  <span v-if="!input" class="inline-flex items-center gap-0.5 text-accent-600" role="img" :aria-label="`${model} out of 5 stars`">
    <AppIcon v-for="n in 5" :key="n" name="star" :size="size" :filled="n <= model" :class="n <= model ? '' : 'text-ink-muted/40'" />
  </span>

  <!-- Input -->
  <div v-else>
    <div class="flex items-center gap-1" role="radiogroup" :aria-label="label">
      <button
        v-for="n in 5"
        :key="n"
        type="button"
        role="radio"
        :aria-checked="model === n"
        :aria-label="`${n} star${n === 1 ? '' : 's'}: ${LABELS[n]}`"
        :tabindex="model === n || (!model && n === 1) ? 0 : -1"
        class="flex h-11 w-11 items-center justify-center rounded-full transition-transform focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:outline-none active:scale-90 motion-reduce:transition-none"
        :class="n <= model ? 'text-accent-600' : 'text-ink-muted/40 hover:text-accent-600/70'"
        @click="model = n"
        @keydown="onKey($event, n)"
      >
        <AppIcon name="star" :size="size" :filled="n <= model" />
      </button>
      <span class="ml-2 text-sm font-medium text-ink-soft" aria-live="polite">{{ word }}</span>
    </div>
  </div>
</template>
