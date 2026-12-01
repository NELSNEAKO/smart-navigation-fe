<script setup>
// "Tell us how it went" sheet: stars, optional name, comment. Sent to the admin's Feedback page;
// approved reviews may appear on the home screen (the form says so).
import { computed, ref, watch } from 'vue'
import { sendFeedback } from '../lib/api'
import { feedbackSheet, closeFeedback, markFeedbackSent } from '../lib/feedback-sheet'
import { useDialogFocus } from '../composables/useDialogFocus'
import AppIcon from './ui/AppIcon.vue'
import StarRating from './StarRating.vue'

const MAX = 1000
const open = computed(() => feedbackSheet.open)
const sheet = ref(null)
useDialogFocus(open, sheet, { onEscape: closeFeedback })

const form = ref({ rating: 0, name: '', comment: '', website: '' })
const state = ref('form') // form | sending | sent
const error = ref('')
const touched = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  if (state.value === 'sent') {
    form.value = { rating: 0, name: '', comment: '', website: '' } // a fresh form next time
    state.value = 'form'
  }
  if (feedbackSheet.rating) form.value.rating = feedbackSheet.rating
  error.value = ''
  touched.value = false
})

const commentOk = computed(() => form.value.comment.trim().length >= 3)
const missing = computed(() => (!form.value.rating ? 'Choose a star rating' : !commentOk.value ? 'Write a few words about your experience' : ''))

async function submit() {
  touched.value = true
  if (missing.value) return
  state.value = 'sending'
  error.value = ''
  try {
    await sendFeedback({ rating: form.value.rating, name: form.value.name.trim() || undefined, comment: form.value.comment.trim(), website: form.value.website })
    markFeedbackSent()
    state.value = 'sent'
  } catch (e) {
    state.value = 'form'
    error.value = e.status === 0 ? 'You seem to be offline. Your message is still here; try again when you’re connected.' : e.message
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition enter-from-class="opacity-0" leave-to-class="opacity-0" enter-active-class="transition-opacity" leave-active-class="transition-opacity">
      <div v-if="open" class="fixed inset-0 z-[1500] bg-ink/45" @click="closeFeedback" />
    </Transition>
    <Transition enter-from-class="translate-y-full" leave-to-class="translate-y-full" enter-active-class="transition-transform duration-200" leave-active-class="transition-transform duration-200">
      <section
        v-if="open"
        ref="sheet"
        tabindex="-1"
        class="fixed inset-x-0 bottom-0 z-[1500] mx-auto max-h-[92dvh] max-w-xl overflow-y-auto rounded-t-3xl bg-surface px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] font-sans text-ink shadow-2xl outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fb-title"
      >
        <div class="flex justify-center pb-3"><span class="h-1.5 w-10 rounded-full bg-line" /></div>
        <button type="button" class="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-ink-soft" aria-label="Close" @click="closeFeedback">
          <AppIcon name="x" :size="18" />
        </button>

        <!-- Thanks -->
        <div v-if="state === 'sent'" class="flex flex-col items-center py-6 text-center" role="status">
          <span class="flex h-14 w-14 items-center justify-center rounded-full bg-success-600 text-white"><AppIcon name="check" :size="28" /></span>
          <h2 id="fb-title" class="mt-4 text-xl font-semibold tracking-tight">Thanks for your feedback!</h2>
          <p class="mt-1 max-w-xs text-ink-soft">The campus team reads every message and uses it to make the map better.</p>
          <button type="button" class="mt-6 h-12 w-full rounded-xl bg-primary-600 font-semibold text-white active:bg-primary-700" @click="closeFeedback">Done</button>
        </div>

        <!-- Form -->
        <form v-else novalidate @submit.prevent="submit">
          <h2 id="fb-title" class="pr-10 text-xl font-semibold tracking-tight">How was TCC Campus Navigator?</h2>
          <p class="mt-1 text-sm text-ink-soft">Tell us what worked and what didn't. It helps us improve the map for everyone.</p>

          <fieldset class="mt-5">
            <legend class="mb-1 text-sm font-medium text-ink-soft">Your rating</legend>
            <StarRating v-model="form.rating" input :size="30" label="Your rating" />
            <p v-if="touched && !form.rating" class="mt-1 text-sm text-danger-600">Choose a star rating.</p>
          </fieldset>

          <label class="mt-4 block">
            <span class="mb-1.5 block text-sm font-medium text-ink-soft">Your name <span class="font-normal text-ink-muted">(optional)</span></span>
            <input
              v-model="form.name"
              maxlength="60"
              autocomplete="name"
              placeholder="Leave blank to stay anonymous"
              class="block h-11 w-full rounded-md border border-line bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-primary-600 focus:ring-2 focus:ring-primary-100 focus:outline-none"
            />
          </label>

          <label class="mt-4 block">
            <span class="mb-1.5 flex items-baseline justify-between text-sm font-medium text-ink-soft">
              Your feedback <span class="text-xs font-normal text-ink-muted tabular-nums">{{ form.comment.length }}/{{ MAX }}</span>
            </span>
            <textarea
              v-model="form.comment"
              :maxlength="MAX"
              rows="4"
              placeholder="e.g. I found Room 301 easily, but the map took long to load."
              :aria-invalid="touched && !commentOk"
              aria-describedby="fb-comment-error"
              class="block w-full rounded-md border bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:ring-2 focus:ring-primary-100 focus:outline-none"
              :class="touched && !commentOk ? 'border-danger-600' : 'border-line focus:border-primary-600'"
            />
            <span v-if="touched && !commentOk" id="fb-comment-error" class="mt-1 block text-sm text-danger-600">Write a few words about your experience.</span>
          </label>

          <!-- Honeypot: hidden from people, bots fill it in -->
          <input v-model="form.website" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="absolute -left-[9999px] h-0 w-0 opacity-0" />

          <p v-if="error" class="mt-4 rounded-lg bg-danger-50 p-3 text-sm text-danger-600" role="alert">{{ error }}</p>

          <button
            type="submit"
            class="mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 text-lg font-semibold text-white shadow-md active:bg-primary-700 disabled:opacity-60"
            :disabled="state === 'sending'"
          >
            <AppIcon v-if="state === 'sending'" name="loader" :size="20" class="animate-spin motion-reduce:animate-none" />
            {{ state === 'sending' ? 'Sending…' : 'Send feedback' }}
          </button>
          <p v-if="touched && missing && state !== 'sending'" class="mt-2 text-center text-sm text-ink-muted">{{ missing }} to send.</p>
          <p class="mt-3 text-center text-xs text-ink-muted">If approved, your name and review may appear on the home screen for other visitors.</p>
        </form>
      </section>
    </Transition>
  </Teleport>
</template>
