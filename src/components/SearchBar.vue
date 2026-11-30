<script setup>
import { ref, onMounted } from 'vue'
import AppIcon from './ui/AppIcon.vue'

const model = defineModel({ type: String, default: '' })
const props = defineProps({
  autofocus: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  placeholder: { type: String, default: 'Search a building or room' },
})
defineEmits(['activate'])

const input = ref(null)
onMounted(() => props.autofocus && input.value?.focus())
function clear() {
  model.value = ''
  input.value?.focus()
}
</script>

<template>
  <label class="flex h-12 items-center gap-2 rounded-full bg-surface pr-1.5 pl-4 shadow-md ring-1 ring-line focus-within:ring-2 focus-within:ring-primary-600">
    <AppIcon name="search" :size="20" class="shrink-0 text-ink-muted" />
    <span class="sr-only">{{ placeholder }}</span>
    <input
      ref="input"
      v-model="model"
      type="search"
      inputmode="search"
      enterkeyhint="search"
      autocomplete="off"
      :readonly="readonly"
      :placeholder="placeholder"
      class="w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden"
      @focus="$emit('activate')"
      @click="$emit('activate')"
    />
    <button v-if="model && !readonly" type="button" class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-canvas" aria-label="Clear search" @click="clear">
      <AppIcon name="x" :size="18" />
    </button>
  </label>
</template>
