<script setup>
import AppIcon from '../components/ui/AppIcon.vue'
// Connection check: frontend -> backend -> database. Open /status on any environment.
import { onMounted, ref } from 'vue'
import { API_BASE, getHealth, getMap } from '../lib/api'

const origin = window.location.origin
const checks = ref([])
const running = ref(false)

async function run() {
  running.value = true
  const results = []

  const started = performance.now()
  try {
    const h = await getHealth()
    const ms = Math.round(performance.now() - started)
    results.push({
      name: 'Backend reachable',
      ok: h.httpStatus === 200 || h.httpStatus === 503,
      detail: `HTTP ${h.httpStatus} in ${ms} ms${ms > 5000 ? ' (Render was probably waking up)' : ''}`,
    })
    results.push({
      name: 'Database connected',
      ok: h.db === 'ok',
      detail: h.db === 'ok' ? 'MongoDB Atlas answered' : `${h.dbHint || 'No answer'}${h.dbCode ? ` (${h.dbCode})` : ''}`,
    })
  } catch {
    results.push({ name: 'Backend reachable', ok: false, detail: 'No answer. Check the API address and that the backend is running.' })
  }

  try {
    const data = await getMap()
    results.push({
      name: 'Campus data',
      ok: true,
      detail: `${data.buildings.length} buildings, ${data.nodes.length} path points, ${data.edges.length} paths`,
    })
  } catch (e) {
    results.push({ name: 'Campus data', ok: false, detail: e.message })
  }

  checks.value = results
  running.value = false
}

onMounted(run)
</script>

<template>
  <main class="mx-auto min-h-dvh max-w-lg bg-canvas p-5 font-sans text-ink">
    <h1 class="text-xl font-semibold">Connection status</h1>
    <p class="mt-1 text-sm text-ink-muted">
      Frontend: <span class="font-mono">{{ origin }}</span><br />
      API: <span class="font-mono">{{ API_BASE.startsWith('http') ? API_BASE : origin + API_BASE }}</span>
    </p>

    <ul class="mt-4 space-y-2">
      <li v-for="c in checks" :key="c.name" class="flex gap-3 rounded-xl bg-surface p-3 ring-1 ring-line">
        <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full" :class="c.ok ? 'bg-success-50 text-success-600' : 'bg-danger-50 text-danger-600'">
          <AppIcon :name="c.ok ? 'check' : 'x'" :size="15" /><span class="sr-only">{{ c.ok ? 'OK' : 'Failed' }}</span>
        </span>
        <span>
          <span class="block font-medium">{{ c.name }}</span>
          <span class="block text-sm text-ink-soft">{{ c.detail }}</span>
        </span>
      </li>
    </ul>
    <p v-if="running" class="mt-4 text-sm text-ink-muted" role="status">Checking… (the first request can take up to a minute while Render wakes up)</p>

    <div class="mt-6 flex gap-3">
      <button type="button" class="h-11 rounded-xl bg-primary-600 px-4 font-semibold text-white active:bg-primary-700 disabled:opacity-60" :disabled="running" @click="run">{{ running ? 'Checking…' : 'Check again' }}</button>
      <RouterLink to="/" class="flex h-11 items-center px-4 font-semibold text-primary-600">Back to home</RouterLink>
    </div>
  </main>
</template>
