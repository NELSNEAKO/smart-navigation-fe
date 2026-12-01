<script setup>
// Visitor feedback: read it, see the overall rating, show the good ones on the visitor home screen.
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { admin } from '../../lib/api'
import { toast, confirmAction } from '../../lib/feedback'
import { feedbackUnread } from '../../lib/feedback-admin'
import AppIcon from '../../components/ui/AppIcon.vue'
import PageHeader from '../../components/ui/PageHeader.vue'
import UiButton from '../../components/ui/UiButton.vue'
import UiBadge from '../../components/ui/UiBadge.vue'
import UiEmpty from '../../components/ui/UiEmpty.vue'
import StarRating from '../../components/StarRating.vue'

const route = useRoute()
const router = useRouter()

const status = ref('loading') // loading | ready | error
const items = ref([])
const newIds = ref(new Set()) // unseen when this page opened: keep the "New" badge for this visit
const busyId = ref(null)

async function load() {
  status.value = 'loading'
  try {
    items.value = await admin.listFeedback()
    newIds.value = new Set(items.value.filter((f) => !f.seen).map((f) => f.id))
    status.value = 'ready'
    if (newIds.value.size) {
      await admin.markFeedbackSeen().catch(() => {})
      feedbackUnread.value = 0
    }
  } catch {
    status.value = 'error'
  }
}
onMounted(load)

// ---- Summary ----
const total = computed(() => items.value.length)
const average = computed(() => (total.value ? items.value.reduce((n, f) => n + f.rating, 0) / total.value : 0))
const shown = computed(() => items.value.filter((f) => f.approved).length)
const dist = computed(() => [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: items.value.filter((f) => f.rating === s).length })))

// ---- Filters (kept in the URL so back/refresh keep them) ----
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'shown', label: 'On home screen' },
  { id: 'low', label: '1–2 stars' },
]
const filter = computed(() => (FILTERS.some((f) => f.id === route.query.filter) ? route.query.filter : 'all'))
const setFilter = (id) => router.replace({ query: id === 'all' ? {} : { filter: id } })
const count = (id) => items.value.filter((f) => matches(f, id)).length
function matches(f, id) {
  if (id === 'new') return newIds.value.has(f.id)
  if (id === 'shown') return !!f.approved
  if (id === 'low') return f.rating <= 2
  return true
}
const visible = computed(() => items.value.filter((f) => matches(f, filter.value)))

const when = (iso) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })

async function toggleShown(f) {
  busyId.value = f.id
  try {
    const updated = await admin.setFeedbackApproved(f.id, !f.approved)
    Object.assign(f, updated)
    toast(f.approved ? 'Shown on the visitor home screen' : 'Removed from the home screen')
  } catch (e) {
    toast.error(e.message)
  } finally {
    busyId.value = null
  }
}

async function remove(f) {
  const ok = await confirmAction({
    title: `Delete ${f.name || 'Anonymous'}'s feedback?`,
    message: `“${f.comment.length > 80 ? f.comment.slice(0, 80) + '…' : f.comment}” will be deleted${f.approved ? ' and removed from the home screen' : ''}. This can't be undone.`,
    confirmLabel: 'Delete feedback',
  })
  if (!ok) return
  busyId.value = f.id
  try {
    await admin.deleteFeedback(f.id)
    items.value = items.value.filter((x) => x.id !== f.id)
    toast('Feedback deleted')
  } catch (e) {
    toast.error(e.message)
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <div>
    <PageHeader title="Feedback" description="What visitors say about the app. Show the helpful reviews on the visitor home screen." />

    <!-- Loading -->
    <div v-if="status === 'loading'" class="space-y-3" aria-busy="true" aria-label="Loading feedback">
      <div class="grid gap-3 sm:grid-cols-3">
        <div v-for="n in 3" :key="n" class="h-24 animate-pulse rounded-xl bg-line/60 motion-reduce:animate-none" />
      </div>
      <div v-for="n in 3" :key="'r' + n" class="h-28 animate-pulse rounded-xl bg-line/60 motion-reduce:animate-none" />
    </div>

    <!-- Error -->
    <section v-else-if="status === 'error'" class="rounded-xl border border-line bg-surface shadow-xs">
      <UiEmpty icon="alert" title="Couldn't load the feedback" text="Check your connection. If the server was asleep, it may need a minute to wake up.">
        <UiButton icon="undo" @click="load">Try again</UiButton>
      </UiEmpty>
    </section>

    <!-- Nothing yet -->
    <section v-else-if="!total" class="rounded-xl border border-line bg-surface shadow-xs">
      <UiEmpty icon="message" title="No feedback yet" text="Visitors can send feedback from the home screen and right after they arrive. New messages will show up here." />
    </section>

    <template v-else>
      <!-- Summary -->
      <div class="grid gap-3 sm:grid-cols-3 lg:gap-4">
        <div class="rounded-xl border border-line bg-surface p-4 shadow-xs lg:p-5">
          <p class="text-sm font-medium text-ink-muted">Average rating</p>
          <p class="mt-1 flex items-baseline gap-2">
            <span class="text-3xl font-semibold tabular-nums">{{ average.toFixed(1) }}</span>
            <StarRating :model-value="Math.round(average)" :size="16" />
          </p>
          <p class="text-sm text-ink-muted">from {{ total }} review{{ total === 1 ? '' : 's' }}</p>
        </div>
        <div class="rounded-xl border border-line bg-surface p-4 shadow-xs lg:p-5">
          <p class="mb-2 text-sm font-medium text-ink-muted">Ratings</p>
          <ul class="space-y-1">
            <li v-for="d in dist" :key="d.stars" class="flex items-center gap-2 text-xs">
              <span class="w-6 text-ink-soft tabular-nums">{{ d.stars }}★</span>
              <span class="h-2 flex-1 overflow-hidden rounded-full bg-canvas ring-1 ring-line ring-inset">
                <span class="block h-full rounded-full bg-primary-600" :style="{ width: `${total ? (d.count / total) * 100 : 0}%` }" />
              </span>
              <span class="w-6 text-right text-ink-muted tabular-nums">{{ d.count }}</span>
            </li>
          </ul>
        </div>
        <div class="rounded-xl border border-line bg-surface p-4 shadow-xs lg:p-5">
          <p class="text-sm font-medium text-ink-muted">On the home screen</p>
          <p class="mt-1 text-3xl font-semibold tabular-nums">{{ shown }}</p>
          <p class="text-sm text-ink-muted">{{ shown ? 'visible to visitors (newest 12)' : 'Pick good reviews below to show them' }}</p>
        </div>
      </div>

      <!-- Filters -->
      <div class="mt-6 flex gap-1 overflow-x-auto rounded-lg bg-canvas p-1 ring-1 ring-line ring-inset" role="tablist" aria-label="Filter feedback">
        <button
          v-for="f in FILTERS"
          :key="f.id"
          type="button"
          role="tab"
          :aria-selected="filter === f.id"
          class="flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap"
          :class="filter === f.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'"
          @click="setFilter(f.id)"
        >
          {{ f.label }} <span class="text-xs tabular-nums" :class="filter === f.id ? 'text-ink-muted' : ''">{{ count(f.id) }}</span>
        </button>
      </div>

      <!-- List -->
      <section v-if="!visible.length" class="mt-4 rounded-xl border border-line bg-surface shadow-xs">
        <UiEmpty icon="search" :title="`No feedback in “${FILTERS.find((f) => f.id === filter).label}”`" text="Try another filter.">
          <UiButton variant="secondary" @click="setFilter('all')">Show all feedback</UiButton>
        </UiEmpty>
      </section>
      <ul v-else class="mt-4 space-y-3">
        <li v-for="f in visible" :key="f.id" class="rounded-xl border bg-surface p-4 shadow-xs sm:p-5" :class="f.approved ? 'border-success-600/30' : 'border-line'">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StarRating :model-value="f.rating" :size="16" />
            <span class="font-medium">{{ f.name || 'Anonymous' }}</span>
            <span class="text-sm text-ink-muted">{{ when(f.createdAt) }}</span>
            <span class="ml-auto flex gap-1.5">
              <UiBadge v-if="newIds.has(f.id)" tone="primary">New</UiBadge>
              <UiBadge v-if="f.approved" tone="success">On home screen</UiBadge>
            </span>
          </div>
          <p class="mt-2 whitespace-pre-line text-ink">{{ f.comment }}</p>
          <div class="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
            <UiButton size="sm" :variant="f.approved ? 'secondary' : 'primary'" :icon="f.approved ? 'eye' : 'check'" :loading="busyId === f.id" @click="toggleShown(f)">
              {{ f.approved ? 'Remove from home screen' : 'Show on home screen' }}
            </UiButton>
            <UiButton size="sm" variant="quiet" icon="trash" class="ml-auto !text-danger-600" :disabled="busyId === f.id" @click="remove(f)">Delete</UiButton>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>
