<script setup>
import { computed, ref } from 'vue'
import { admin } from '../../lib/api'
import { toast, confirmAction } from '../../lib/feedback'
import { useRouter } from 'vue-router'
import { useMapStore } from '../../stores/map'
import { campusHealth } from '../../lib/campusHealth'
import AppIcon from '../../components/ui/AppIcon.vue'
import PageHeader from '../../components/ui/PageHeader.vue'
import UiButton from '../../components/ui/UiButton.vue'
import UiBadge from '../../components/ui/UiBadge.vue'

const campus = useMapStore()
const router = useRouter()

const health = computed(() => campusHealth(campus))
const entrances = computed(() => campus.nodes.filter((n) => n.buildingId))

// Buildings still called "Building 12" (traced from OpenStreetMap) that visitors can see.
const unnamed = computed(() => campus.buildings.filter((b) => !b.hidden && /^Building \d+$/.test(b.name)))
const hiding = ref(false)
async function hideUnnamed() {
  const list = unnamed.value
  const ok = await confirmAction({
    title: `Hide ${list.length} unnamed building${list.length === 1 ? '' : 's'} from visitors?`,
    message: 'They stay on the map as plain outlines, but won’t appear in search, lists or labels. You can show any of them again in Buildings.',
    confirmLabel: 'Hide from visitors',
    danger: false,
  })
  if (!ok) return
  hiding.value = true
  let done = 0
  try {
    for (const b of list) {
      await admin.update('buildings', b.id, { hidden: true })
      done++
    }
    toast(`${done} building${done === 1 ? '' : 's'} hidden from visitors`)
  } catch (e) {
    toast.error(`Stopped after ${done}: ${e.message}`)
  } finally {
    hiding.value = false
    await campus.load(true)
  }
}

const stats = computed(() => [
  { label: 'Buildings', value: campus.buildings.length, icon: 'building', to: '/admin/buildings' },
  { label: 'Entrances', value: entrances.value.length, icon: 'door', to: '/admin/nodes' },
  { label: 'Paths', value: campus.edges.length, icon: 'route', to: '/admin/nodes' },
  { label: 'Rooms', value: campus.buildings.reduce((n, b) => n + (b.floors ?? []).reduce((m, f) => m + (f.rooms?.length ?? 0), 0), 0), icon: 'door', to: '/admin/buildings' },
])

// Setup guide: the order that makes navigation work.
const steps = computed(() => [
  {
    title: 'Set the campus area',
    text: 'Choose the centre and radius. Visitors only see the map inside it.',
    done: !!campus.campus,
    to: '/admin/campus',
    action: 'Set campus area',
  },
  {
    title: 'Draw the campus map',
    text: 'Draw each building, the roads, crossings and areas visitors will see.',
    done: campus.buildings.some((b) => b.shape?.points?.length >= 3),
    to: '/admin/map',
    action: 'Draw map',
  },
  {
    title: 'Add the buildings',
    text: 'Name each building and drop its pin on the map.',
    done: campus.buildings.length > 0,
    to: '/admin/buildings',
    action: 'Add building',
  },
  {
    title: 'Mark building entrances',
    text: 'Place a point at each door and link it to its building.',
    done: campus.places.length > 0 && campus.places.every((b) => health.value.perBuilding.get(b.id)?.entrances > 0),
    to: '/admin/nodes',
    action: 'Open paths map',
  },
  {
    title: 'Draw the walkways',
    text: 'Connect gates, corners and entrances with paths people can walk.',
    done: campus.edges.length > 0,
    to: '/admin/nodes',
    action: 'Draw paths',
  },
  {
    title: 'Print the campus QR code',
    text: 'Put it at the gate so visitors open the app. GPS does the rest.',
    done: false,
    optional: true,
    to: '/admin/settings',
    action: 'Get QR code',
  },
  {
    title: 'Add floors and rooms',
    text: 'So visitors can search for a room and see which floor it is on.',
    done: campus.buildings.some((b) => health.value.perBuilding.get(b.id)?.rooms > 0),
    to: '/admin/buildings',
    action: 'Add rooms',
  },
])
// Optional steps (like printing the QR) can't be detected, so they don't count toward progress.
const required = computed(() => steps.value.filter((s) => !s.optional))
const doneCount = computed(() => required.value.filter((s) => s.done).length)

function openIssue(issue) {
  if (issue.buildingId && issue.fix === 'Move pin') router.push({ path: '/admin/buildings', query: { edit: issue.buildingId } })
  else if (issue.buildingId && issue.fix === 'Add entrance') router.push({ path: '/admin/buildings', query: { edit: issue.buildingId, tab: 'entrances' } })
  else router.push('/admin/nodes')
}
</script>

<template>
  <div>
    <PageHeader title="Overview" description="Everything visitors need to find their way, and what still needs your attention.">
      <template #actions>
        <a href="/" target="_blank">
          <UiButton variant="secondary" icon="external">Visitor app</UiButton>
        </a>
      </template>
    </PageHeader>

    <!-- Stats -->
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <RouterLink
        v-for="s in stats"
        :key="s.label"
        :to="s.to"
        class="rounded-xl border border-line bg-surface p-4 shadow-xs transition-colors hover:border-primary-100 hover:bg-primary-50/40 lg:p-5"
      >
        <div class="flex items-center justify-between gap-2 text-ink-muted">
          <span class="truncate text-sm font-medium">{{ s.label }}</span>
          <AppIcon :name="s.icon" :size="18" />
        </div>
        <p class="mt-2 text-3xl font-semibold tabular-nums text-ink">{{ s.value }}</p>
      </RouterLink>
    </div>

    <!-- Unnamed buildings visitors can see -->
    <section v-if="unnamed.length" class="mt-6 flex flex-wrap items-start gap-4 rounded-xl border border-warning-600/30 bg-warning-50 p-4 sm:flex-nowrap sm:p-5">
      <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-warning-600 ring-1 ring-warning-600/20"><AppIcon name="eye" :size="20" /></span>
      <div class="min-w-0 flex-1">
        <h2 class="font-semibold">{{ unnamed.length }} building{{ unnamed.length === 1 ? ' has' : 's have' }} no real name</h2>
        <p class="mt-0.5 text-sm text-ink-soft">
          Visitors see names like “{{ unnamed[0].name }}” in search and on the map. Rename the campus buildings, and hide the rest (houses, shops) so search stays clean.
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <UiButton size="sm" icon="eye" :loading="hiding" @click="hideUnnamed">Hide all {{ unnamed.length }} from visitors</UiButton>
          <RouterLink to="/admin/buildings"><UiButton size="sm" variant="secondary" icon="pencil">Rename in Buildings</UiButton></RouterLink>
        </div>
      </div>
    </section>

    <div class="mt-6 grid gap-6 xl:grid-cols-5">
      <!-- Setup guide -->
      <section class="rounded-xl border border-line bg-surface shadow-xs xl:col-span-3">
        <header class="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 class="text-base font-semibold">Campus setup</h2>
            <p class="text-sm text-ink-muted">{{ doneCount }} of {{ required.length }} steps done</p>
          </div>
          <div class="h-2 w-28 overflow-hidden rounded-full bg-canvas ring-1 ring-line ring-inset">
            <div class="h-full rounded-full bg-success-600 transition-all" :style="{ width: `${(doneCount / required.length) * 100}%` }" />
          </div>
        </header>
        <ol class="divide-y divide-line">
          <li v-for="(s, i) in steps" :key="s.title" class="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 py-4 sm:flex-nowrap">
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
              :class="s.done ? 'bg-success-600 text-white' : 'bg-canvas text-ink-soft ring-1 ring-line ring-inset'"
            >
              <AppIcon v-if="s.done" name="check" :size="16" />
              <template v-else>{{ i + 1 }}</template>
            </span>
            <div class="min-w-0 flex-1">
              <p class="font-medium" :class="s.done ? 'text-ink-muted line-through decoration-line' : 'text-ink'">{{ s.title }}<UiBadge v-if="s.optional" class="ml-2 align-middle">Optional</UiBadge></p>
              <p class="text-sm text-ink-muted">{{ s.text }}</p>
            </div>
            <RouterLink v-if="!s.done" :to="s.to" class="ml-11 shrink-0 sm:ml-0">
              <UiButton size="sm" variant="secondary">{{ s.action }}</UiButton>
            </RouterLink>
          </li>
        </ol>
      </section>

      <!-- Needs attention -->
      <section class="rounded-xl border border-line bg-surface shadow-xs xl:col-span-2">
        <header class="border-b border-line px-5 py-4">
          <h2 class="text-base font-semibold">Needs attention</h2>
          <p class="text-sm text-ink-muted">Problems visitors would run into</p>
        </header>
        <div v-if="campus.status === 'loading'" class="px-5 py-8 text-sm text-ink-muted">Checking campus data…</div>
        <div v-else-if="!health.issues.length" class="flex flex-col items-center px-5 py-10 text-center">
          <span class="flex h-10 w-10 items-center justify-center rounded-full bg-success-50 text-success-600"><AppIcon name="check" /></span>
          <p class="mt-3 font-medium">All clear</p>
          <p class="text-sm text-ink-muted">Every building is reachable.</p>
        </div>
        <ul v-else class="divide-y divide-line">
          <li v-for="(issue, i) in health.issues" :key="i">
            <button type="button" class="flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-canvas" @click="openIssue(issue)">
              <AppIcon :name="issue.level === 'warning' ? 'alert' : 'info'" :size="18" class="mt-0.5" :class="issue.level === 'warning' ? 'text-warning-600' : 'text-ink-muted'" />
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-medium text-ink">{{ issue.title }}</span>
                <span class="block text-sm text-ink-muted">{{ issue.text }}</span>
                <span class="mt-1 inline-flex items-center gap-0.5 text-sm font-medium text-primary-600">
                  {{ issue.fix }} <AppIcon name="chevron-right" :size="16" />
                </span>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
