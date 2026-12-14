// "Ask the campus guide" (components/AssistantSheet.vue, mounted once in App.vue).
// The chat lives in memory only: it is gone when the page reloads, and nothing is saved.
import { reactive } from 'vue'
import { getAssistantStatus } from './api'

export const assistant = reactive({
  open: false,
  enabled: false, // true once the backend says the guide is set up (GROQ_API_KEY)
  messages: [], // [{ role: 'user' | 'assistant', content, place? }]
  pending: '', // a question to send as soon as the sheet opens (from a suggestion chip)
})

let checked = null
/** Ask the backend once whether the guide is available. */
export function checkAssistant() {
  checked ??= getAssistantStatus().then((s) => (assistant.enabled = !!s?.enabled))
  return checked
}

export function openAssistant(question = '') {
  assistant.pending = question
  assistant.open = true
}

export function closeAssistant() {
  assistant.open = false
}
