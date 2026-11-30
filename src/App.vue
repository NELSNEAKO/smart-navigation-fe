<script setup>
import { onMounted } from 'vue'
import { useMapStore } from './stores/map'
import LocationSheet from './components/LocationSheet.vue'
import OfflineBanner from './components/OfflineBanner.vue'

const map = useMapStore()
onMounted(() => map.load())
</script>

<template>
  <div class="min-h-dvh">
    <RouterView />
    <LocationSheet />
    <OfflineBanner />
  </div>
</template>
