<script setup>
// "Ask the campus guide": a chat with the AI guide (Groq, through our backend). When the answer
// is a place, a card offers Start navigation, which uses the app's normal routing.
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { askAssistant } from '../lib/api'
import { assistant, closeAssistant } from '../lib/assistant-sheet'
import { useMapStore } from '../stores/map'
import { useDialogFocus } from '../composables/useDialogFocus'
import { askCompassPermission } from '../composables/useHeading'
import AppIcon from './ui/AppIcon.vue'

const SUGGESTIONS = ['Where is the registrar?', 'Asa ang CR?', 'Where is the library?', 'What events are happening today?']
const MAX = 500

const map = useMapStore()
const router = useRouter()
const open = computed(() => assistant.open)
const sheet = ref(null)
const list = ref(null)
const input = ref(null)
useDialogFocus(open, sheet, { onEscape: closeAssistant })

const text = ref('')
const sending = ref(false)
const slow = ref(false) // the server may be waking up (Render free tier)
const error = ref('')

watch(open, async (isOpen) => {
  if (!isOpen) return
  error.value = ''
  if (assistant.pending) {
    const q = assistant.pending
    assistant.pending = ''
    send(q)
  }
  await nextTick()
  scrollDown()
})

function scrollDown() {
  nextTick(() => list.value?.scrollTo({ top: list.value.scrollHeight, behavior: 'smooth' }))
}

async function send(question = text.value) {
  const q = question.trim().slice(0, MAX)
  if (!q || sending.value) return
  if (question === text.value) text.value = ''
  error.value = ''
  assistant.messages.push({ role: 'user', content: q })
  await request()
}

async function request() {
  sending.value = true
  slow.value = false
  const timer = setTimeout(() => (slow.value = true), 5000)
  scrollDown()
  try {
    const history = assistant.messages.slice(-10).map(({ role, content }) => ({ role, content }))
    const { reply, place } = await askAssistant(history)
    assistant.messages.push({ role: 'assistant', content: reply, place: place || null })
  } catch (e) {
    error.value = e.status === 0 ? 'You seem to be offline. The search still works with the saved map.' : e.message
  } finally {
    clearTimeout(timer)
    sending.value = false
    scrollDown()
  }
}

// The last question failed: ask it again.
const canRetry = computed(() => error.value && assistant.messages.at(-1)?.role === 'user')

function newChat() {
  assistant.messages.splice(0)
  error.value = ''
  input.value?.focus()
}

/** Building + room details for a place the guide picked (null if it's not in the loaded map). */
function placeInfo(place) {
  const building = place && map.buildingById.get(place.buildingId)
  if (!building) return null
  const found = place.roomId ? map.findRoom(place.roomId) : null
  return { building, room: found?.room || null, floor: found?.floor || null }
}

async function startNavigation(place) {
  askCompassPermission() // iPhone: must be asked inside the tap
  closeAssistant()
  const how = await map.askLocation()
  if (how === 'cancel') return
  const room = place.roomId ? { room: place.roomId } : {}
  router.push({ name: 'route', params: { buildingId: place.buildingId }, query: how === 'pick' ? { pick: '1', ...room } : { go: '1', ...room } })
}

function details(place) {
  closeAssistant()
  router.push({ name: 'place', params: { buildingId: place.buildingId }, query: place.roomId ? { room: place.roomId } : {} })
}
</script>

<template>
  <Teleport to="body">
    <Transition enter-from-class="opacity-0" leave-to-class="opacity-0" enter-active-class="transition-opacity" leave-active-class="transition-opacity">
      <div v-if="open" class="fixed inset-0 z-[1500] bg-ink/45" @click="closeAssistant" />
    </Transition>
    <Transition enter-from-class="translate-y-full" leave-to-class="translate-y-full" enter-active-class="transition-transform duration-200" leave-active-class="transition-transform duration-200">
      <section
        v-if="open"
        ref="sheet"
        tabindex="-1"
        class="fixed inset-x-0 bottom-0 z-[1500] mx-auto flex h-[88dvh] max-w-xl flex-col rounded-t-3xl bg-surface font-sans text-ink shadow-2xl outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-title"
      >
        <!-- Header -->
        <header class="shrink-0 border-b border-line px-5 pt-2 pb-3">
          <div class="flex justify-center pb-2"><span class="h-1.5 w-10 rounded-full bg-line" /></div>
          <div class="flex items-center gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600"><AppIcon name="sparkles" :size="20" /></span>
            <div class="min-w-0 flex-1">
              <h2 id="ai-title" class="text-lg leading-tight font-semibold tracking-tight">Campus guide</h2>
              <p class="text-sm text-ink-muted">Ask in English, Bisaya or Tagalog</p>
            </div>
            <button v-if="assistant.messages.length" type="button" class="rounded-full px-3 py-1.5 text-sm font-medium text-primary-600 hover:bg-primary-50" @click="newChat">New chat</button>
            <button type="button" class="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-ink-soft" aria-label="Close" @click="closeAssistant">
              <AppIcon name="x" :size="18" />
            </button>
          </div>
        </header>

        <!-- Messages -->
        <div ref="list" class="flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
          <div v-if="!assistant.messages.length" class="px-1 pt-2">
            <p class="text-ink-soft">Hi! I can tell you where offices, rooms and buildings are, and walk you there. Try asking:</p>
            <div class="mt-4 flex flex-wrap gap-2">
              <button
                v-for="s in SUGGESTIONS"
                :key="s"
                type="button"
                class="rounded-full bg-canvas px-3.5 py-2 text-sm font-medium text-ink ring-1 ring-line hover:bg-primary-50 active:bg-primary-50"
                @click="send(s)"
              >
                {{ s }}
              </button>
            </div>
          </div>

          <ul class="space-y-3">
            <li v-for="(m, i) in assistant.messages" :key="i" :class="m.role === 'user' ? 'flex justify-end' : ''">
              <p v-if="m.role === 'user'" class="max-w-[85%] rounded-2xl rounded-br-md bg-primary-600 px-4 py-2.5 whitespace-pre-line text-white">{{ m.content }}</p>
              <div v-else class="max-w-[92%]">
                <p class="rounded-2xl rounded-bl-md bg-canvas px-4 py-2.5 whitespace-pre-line ring-1 ring-line">{{ m.content }}</p>
                <!-- Place card -->
                <div v-if="placeInfo(m.place)" class="mt-2 rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-line">
                  <div class="flex items-center gap-3">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                      <AppIcon :name="placeInfo(m.place).room ? 'door' : 'building'" :size="20" />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate font-medium">{{ placeInfo(m.place).room?.name || placeInfo(m.place).building.name }}</span>
                      <span class="block truncate text-sm text-ink-muted">
                        <template v-if="placeInfo(m.place).room">{{ placeInfo(m.place).floor?.label }} · {{ placeInfo(m.place).building.name }}</template>
                        <template v-else>Building</template>
                      </span>
                    </span>
                  </div>
                  <div class="mt-3 flex gap-2">
                    <button type="button" class="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 font-semibold text-white active:bg-primary-700" @click="startNavigation(m.place)">
                      <AppIcon name="navigation" :size="18" /> Start navigation
                    </button>
                    <button type="button" class="h-11 rounded-xl px-4 font-medium text-primary-600 ring-1 ring-line active:bg-canvas" @click="details(m.place)">Details</button>
                  </div>
                </div>
              </div>
            </li>
          </ul>

          <p v-if="sending" class="mt-3 flex items-center gap-2 px-1 text-sm text-ink-muted" role="status">
            <AppIcon name="loader" :size="16" class="animate-spin motion-reduce:animate-none" />
            {{ slow ? 'Still thinking. The server may be waking up, this can take up to a minute…' : 'Thinking…' }}
          </p>
          <div v-if="error" class="mt-3 rounded-lg bg-danger-50 p-3 text-sm text-danger-600" role="alert">
            {{ error }}
            <button v-if="canRetry" type="button" class="ml-1 font-semibold underline" @click="request()">Try again</button>
          </div>
        </div>

        <!-- Input -->
        <form class="shrink-0 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" @submit.prevent="send()">
          <div class="flex items-center gap-2">
            <input
              ref="input"
              v-model="text"
              :maxlength="MAX"
              type="text"
              enterkeyhint="send"
              autocomplete="off"
              placeholder="Ask about a place on campus"
              aria-label="Your question"
              class="h-12 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-4 text-base text-ink placeholder:text-ink-muted focus:border-primary-600 focus:bg-surface focus:ring-2 focus:ring-primary-100 focus:outline-none"
            />
            <button
              type="submit"
              class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white active:bg-primary-700 disabled:opacity-50"
              :disabled="!text.trim() || sending"
              aria-label="Send"
            >
              <AppIcon name="send" :size="20" />
            </button>
          </div>
          <p class="mt-2 text-center text-xs text-ink-muted">The guide is AI and can make mistakes. Check the map if something looks off.</p>
        </form>
      </section>
    </Transition>
  </Teleport>
</template>
