// Opens the visitor feedback sheet (components/FeedbackSheet.vue, mounted once in App.vue)
// from anywhere: openFeedback() or openFeedback(4) to start with 4 stars.
import { reactive } from 'vue'

const SENT_KEY = 'campusnav.feedbackSent'

export const feedbackSheet = reactive({ open: false, rating: 0, sentAt: readSent() })

function readSent() {
  try {
    return Number(localStorage.getItem(SENT_KEY)) || 0
  } catch {
    return 0
  }
}

export function openFeedback(rating = 0) {
  feedbackSheet.rating = rating
  feedbackSheet.open = true
}

export function closeFeedback() {
  feedbackSheet.open = false
}

/** Remember (on this phone only) that feedback was sent, to say thanks instead of asking again. */
export function markFeedbackSent() {
  feedbackSheet.sentAt = Date.now()
  try {
    localStorage.setItem(SENT_KEY, String(feedbackSheet.sentAt))
  } catch {
    /* fine */
  }
}
