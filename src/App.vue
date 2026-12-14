<script setup>
import { onMounted } from 'vue'
import { useMapStore } from './stores/map'
import LocationSheet from './components/LocationSheet.vue'
import OfflineBanner from './components/OfflineBanner.vue'
import FeedbackSheet from './components/FeedbackSheet.vue'
import AssistantSheet from './components/AssistantSheet.vue'

const map = useMapStore()
onMounted(() => map.load())
</script>

<template>
  <div class="min-h-dvh">
    <RouterView />
    <LocationSheet />
    <OfflineBanner />
    <FeedbackSheet />
    <AssistantSheet />
  </div>
</template>
