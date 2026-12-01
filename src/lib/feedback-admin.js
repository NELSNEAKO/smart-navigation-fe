// Admin: how many feedback messages haven't been looked at yet (badge on the Feedback menu).
import { ref } from 'vue'
import { admin } from './api'

export const feedbackUnread = ref(0)

export async function refreshFeedbackUnread() {
  try {
    const list = await admin.listFeedback()
    feedbackUnread.value = list.filter((f) => !f.seen).length
  } catch {
    /* offline or logged out: keep the last number */
  }
}
