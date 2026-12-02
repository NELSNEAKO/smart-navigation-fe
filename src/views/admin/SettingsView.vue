<script setup>
// Settings: the campus QR code. Scanning it only opens this website (the home screen);
// the visitor's location comes from phone GPS, not from the QR code.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { qrSvg, qrPng, bannerPng } from '../../lib/qrPoster'
import { bannerPdf, pdfSizeProblem } from '../../lib/bannerPdf'
import { rollupPng, BANNER_PRESETS, DEFAULT_BANNER_SIZE, bannerPixels, bannerSizeProblem } from '../../lib/rollupBanner'
import { toast } from '../../lib/feedback'
import AppIcon from '../../components/ui/AppIcon.vue'
import PageHeader from '../../components/ui/PageHeader.vue'
import UiButton from '../../components/ui/UiButton.vue'
import UiField from '../../components/ui/UiField.vue'

const KEY = 'campusnav.qr'
const LIVE_URL = 'https://smart-navigation-fe-tau.vercel.app/'
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
const defaults = () => ({
  url: isLocal ? LIVE_URL : `${location.origin}/`,
  title: 'New on campus?',
  subtitle: 'Scan to find any building, office or room',
  footer: 'Talisay City College',
  size: { ...DEFAULT_BANNER_SIZE }, // banner print size (preset or custom), remembered on this device
})

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { ...defaults(), ...saved, size: { ...DEFAULT_BANNER_SIZE, ...(saved.size || {}) } }
  } catch {
    return defaults()
  }
}
const form = ref(load())
watch(
  form,
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      /* fine */
    }
  },
  { deep: true },
)

const urlError = computed(() => {
  try {
    const u = new URL(form.value.url)
    if (!/^https?:$/.test(u.protocol)) return 'Use a link starting with https://'
    if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return 'This is your computer’s address; phones can’t open it. Use the live website link.'
    return ''
  } catch {
    return 'Enter the full website link, e.g. https://…'
  }
})
const shortUrl = computed(() => form.value.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))

// Print quality (high error correction, pure black, standard white border): see lib/qrPoster.js.
const svg = ref('')
const busy = ref('')
watch(
  () => form.value.url,
  async (url) => {
    if (urlError.value) return (svg.value = '')
    svg.value = await qrSvg(url)
  },
  { immediate: true },
)

function save(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function task(name, fn) {
  busy.value = name
  try {
    await fn()
  } catch (e) {
    toast.error(e.message)
  } finally {
    busy.value = ''
  }
}
const downloadPng = (px, name) =>
  task(name, async () => {
    save(await qrPng(form.value.url, px), `campus-qr-code-${px}px.png`)
    toast(`QR code downloaded (${px} × ${px} px)`)
  })
function downloadSvg() {
  save(new Blob([svg.value], { type: 'image/svg+xml' }), 'campus-qr-code.svg')
  toast('QR code downloaded (SVG). Stays sharp at any size.')
}
// The school logo for print (full resolution of the source file).
const LOGO_PRINT = '/tcc-logo-print.png'
// Load and error events, not img.decode(): decode() can stay pending in some browsers,
// which froze the download. Never wait more than 5 s; print without the logo rather than hang.
let logoPromise = null
function loadLogo() {
  logoPromise ??= new Promise((resolve) => {
    const img = new Image()
    const done = (ok) => resolve(ok && img.naturalWidth ? img : null)
    img.onload = () => done(true)
    img.onerror = () => done(false)
    setTimeout(() => done(img.complete), 5000)
    img.src = LOGO_PRINT
  }).then((img) => {
    if (!img) logoPromise = null // try again next time
    return img
  })
  return logoPromise
}
async function logoDataUrl() {
  try {
    const blob = await (await fetch(LOGO_PRINT)).blob()
    return await new Promise((resolve) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result)
      r.onerror = () => resolve('')
      r.readAsDataURL(blob)
    })
  } catch {
    return ''
  }
}

const downloadBanner = () =>
  task('banner', async () => {
    const data = { ...form.value, shortUrl: shortUrl.value }
    const logo = await loadLogo()
    const blob = await bannerPng(data, 3600, logo).catch(() => bannerPng(data, 2400, logo)) // phones have a canvas size limit
    save(blob, 'campus-qr-banner.png')
    toast('Banner design downloaded (2 × 3 ft at 150 dpi)')
  })

// Tall banner at any print size: a preset (36 × 72 in by default) or a custom width × height.
const DPI_OPTIONS = [
  { value: 72, label: '72 dpi (smaller file)' },
  { value: 100, label: '100 dpi (recommended)' },
  { value: 150, label: '150 dpi (sharpest)' },
]
const presetOptions = [...BANNER_PRESETS.map((p) => ({ value: p.id, label: p.label })), { value: 'custom', label: 'Custom size…' }]
function choosePreset(id) {
  const p = BANNER_PRESETS.find((x) => x.id === id)
  form.value.size = p ? { ...form.value.size, preset: p.id, w: p.w, h: p.h, unit: p.unit } : { ...form.value.size, preset: 'custom' }
}
const size = computed(() => form.value.size)
const sizeLabel = computed(() => `${+size.value.w} × ${+size.value.h} ${size.value.unit}`)
const sizeProblem = computed(() => bannerSizeProblem({ w: +size.value.w, h: +size.value.h }))
const pixels = computed(() => (sizeProblem.value ? null : bannerPixels({ w: +size.value.w, h: +size.value.h, unit: size.value.unit, dpi: +size.value.dpi })))

async function makeBannerPng() {
  const data = { ...form.value, shortUrl: shortUrl.value }
  const logo = await loadLogo()
  const px = pixels.value
  // Phones have a lower canvas limit: retry at a third of the size before giving up.
  return rollupPng(data, px, logo).catch(() => rollupPng(data, { width: Math.round(px.width / 3), height: Math.round(px.height / 3) }, logo))
}
const bannerFileName = (ext) => `tcc-banner-${+size.value.w}x${+size.value.h}${size.value.unit}.${ext}`
const pdfProblem = computed(() => (sizeProblem.value ? '' : pdfSizeProblem({ w: +size.value.w, h: +size.value.h, unit: size.value.unit })))

const downloadRollup = () =>
  task('rollup', async () => {
    if (sizeProblem.value) return toast.error(sizeProblem.value)
    save(await makeBannerPng(), bannerFileName('png'))
    toast(`Banner downloaded (${sizeLabel.value}, PNG)`)
  })
// Same image in a PDF whose page is exactly the banner size, for printers that ask for PDF.
const downloadRollupPdf = () =>
  task('rollup-pdf', async () => {
    if (sizeProblem.value) return toast.error(sizeProblem.value)
    const pdf = await bannerPdf(await makeBannerPng(), { w: +size.value.w, h: +size.value.h, unit: size.value.unit }, { title: `TCC banner ${sizeLabel.value}` })
    save(pdf, bannerFileName('pdf'))
    toast(`Banner downloaded (${sizeLabel.value}, PDF)`)
  })

const rollupPreview = ref('')
let previewTimer = null
let previewLogo = null
async function renderPreview() {
  if (urlError.value) return
  previewLogo ??= await loadLogo()
  try {
    if (sizeProblem.value) return
    const w = 480
    const ratio = (+size.value.h || 2) / (+size.value.w || 1)
    const blob = await rollupPng({ ...form.value, shortUrl: shortUrl.value }, { width: w, height: Math.round(w * ratio) }, previewLogo)
    if (rollupPreview.value) URL.revokeObjectURL(rollupPreview.value)
    rollupPreview.value = URL.createObjectURL(blob)
  } catch {
    /* preview only */
  }
}
watch(
  form,
  () => {
    clearTimeout(previewTimer)
    previewTimer = setTimeout(renderPreview, 300) // wait until typing pauses
  },
  { deep: true, immediate: true },
)
onBeforeUnmount(() => {
  clearTimeout(previewTimer)
  if (rollupPreview.value) URL.revokeObjectURL(rollupPreview.value)
})

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
async function printPoster() {
  const w = window.open('', '_blank') // open inside the tap, or pop-up blockers stop it
  if (!w) return toast.error('Allow pop-ups for this site to print the poster')
  w.document.write('<p style="font-family:sans-serif;padding:2rem">Preparing the poster…</p>')
  const logo = await logoDataUrl() // embedded so it prints even offline
  w.document.open()
  const f = form.value
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Campus QR poster</title>
<style>
  @page { size: A4; margin: 0 }
  * { box-sizing: border-box }
  body { margin: 0; font-family: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif; color: #0f172a }
  .poster { width: 210mm; height: 297mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 20mm }
  .logo { width: 34mm; height: 34mm; margin-bottom: 6mm }
  .badge { background: #055a8f; color: #fff; border-radius: 999px; padding: 3mm 7mm; font-weight: 600; font-size: 14pt; letter-spacing: .02em }
  h1 { font-size: 40pt; line-height: 1.1; margin: 8mm 0 0; color: #272b89 }
  .rule { width: 18mm; height: 1.6mm; border-radius: 1mm; background: #e7a033; margin: 5mm 0 5mm }
  p.sub { font-size: 18pt; color: #475569; margin: 0 0 10mm }
  .qr { width: 112mm; height: 112mm; padding: 4mm; border: 1.2mm solid #0692e4; border-radius: 6mm }
  .qr svg { width: 100%; height: 100% }
  .steps { display: flex; gap: 8mm; margin-top: 10mm; font-size: 13pt; color: #334155 }
  .steps b { display: inline-flex; width: 8mm; height: 8mm; border-radius: 50%; background: #d6eefc; color: #055a8f; align-items: center; justify-content: center; margin-right: 2mm }
  .url { margin-top: 10mm; font-size: 12pt; color: #64748b }
  .foot { margin-top: 3mm; font-weight: 600; font-size: 13pt }
</style></head><body><div class="poster">
  ${logo ? `<img class="logo" src="${logo}" alt="Talisay City College logo">` : ''}
  <span class="badge">Campus map &amp; directions</span>
  <h1>${esc(f.title)}</h1>
  <div class="rule"></div>
  <p class="sub">${esc(f.subtitle)}</p>
  <div class="qr">${svg.value}</div>
  <div class="steps"><span><b>1</b>Open your camera</span><span><b>2</b>Scan the code</span><span><b>3</b>Search &amp; go</span></div>
  <div class="url">or open ${esc(shortUrl.value)}</div>
  <div class="foot">${esc(f.footer)}</div>
</div><script>window.onload = () => { window.focus(); window.print() }<\/script></body></html>`)
  w.document.close()
}

function reset() {
  form.value = defaults()
  toast('Back to the default text and link')
}
</script>

<template>
  <div>
    <PageHeader title="Settings" description="Print the campus QR code. Visitors scan it to open this navigation app on their phone." />

    <section class="rounded-xl border border-line bg-surface shadow-xs">
      <div class="flex items-start gap-3 border-b border-line p-4 sm:p-5">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600"><AppIcon name="qr" :size="20" /></span>
        <div>
          <h2 class="text-base font-semibold">Visitor QR code</h2>
          <p class="text-sm text-ink-muted">Put it at the gate, the lobby or the guard house. Scanning opens the home screen; the phone's GPS finds where they are.</p>
        </div>
      </div>

      <div class="grid gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <!-- Settings -->
        <div class="space-y-5">
          <UiField v-model="form.url" type="url" label="Link the QR code opens" :error="urlError" hint="Your live visitor website. Change it only if the website address changes." />
          <UiField v-model="form.title" label="Poster title" maxlength="60" />
          <UiField v-model="form.subtitle" label="Poster subtitle" maxlength="90" />
          <UiField v-model="form.footer" label="Bottom line (campus or school name)" maxlength="80" />

          <div class="space-y-3 border-t border-line pt-4">
            <p class="text-sm font-semibold text-ink">For a banner or tarpaulin</p>
            <div class="grid gap-3 sm:grid-cols-2">
              <UiField :model-value="size.preset" as="select" label="Banner size" :options="presetOptions" @update:model-value="choosePreset" />
              <UiField v-model.number="form.size.dpi" as="select" label="Print resolution" :options="DPI_OPTIONS" />
            </div>
            <div v-if="size.preset === 'custom'" class="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
              <UiField v-model.number="form.size.w" type="number" label="Width" min="1" step="any" />
              <UiField v-model.number="form.size.h" type="number" label="Height" min="1" step="any" />
              <UiField v-model="form.size.unit" as="select" label="Unit" :options="[{ value: 'in', label: 'inches' }, { value: 'cm', label: 'cm' }]" />
            </div>
            <p v-if="sizeProblem" class="text-sm text-danger-600" role="alert">{{ sizeProblem }}</p>
            <p v-else class="text-sm text-ink-muted">
              Downloads at <b class="font-medium text-ink tabular-nums">{{ pixels.width }} × {{ pixels.height }} px</b> ({{ pixels.dpi }} dpi) = exactly {{ sizeLabel }} when printed at 100%.
              <span v-if="pixels.note" class="block text-warning-600">{{ pixels.note }}</span>
              <span v-if="pdfProblem" class="block text-warning-600">{{ pdfProblem }}</span>
            </p>
            <div class="flex flex-wrap gap-2">
              <UiButton icon="download" :disabled="!svg || !!sizeProblem" :loading="busy === 'rollup'" @click="downloadRollup">Banner {{ sizeLabel }} (PNG)</UiButton>
              <UiButton variant="secondary" icon="download" :disabled="!svg || !!sizeProblem || !!pdfProblem" :title="pdfProblem || undefined" :loading="busy === 'rollup-pdf'" @click="downloadRollupPdf">PDF</UiButton>
              <UiButton variant="secondary" icon="download" :disabled="!svg" :loading="busy === 'banner'" @click="downloadBanner">Banner 2 × 3 ft (PNG)</UiButton>
              <UiButton variant="secondary" icon="download" :disabled="!svg" @click="downloadSvg">QR only (SVG, any size)</UiButton>
              <UiButton variant="secondary" icon="download" :disabled="!svg" :loading="busy === 'big'" @click="downloadPng(6000, 'big')">QR only (PNG 6000 px)</UiButton>
            </div>
            <p class="text-sm font-semibold text-ink">For paper</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <UiButton icon="printer" variant="secondary" :disabled="!svg" @click="printPoster">Print poster (A4)</UiButton>
            <UiButton variant="secondary" icon="download" :disabled="!svg" :loading="busy === 'small'" @click="downloadPng(1200, 'small')">QR only (PNG 1200 px)</UiButton>
            <a :href="form.url" target="_blank" rel="noopener" class="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm font-medium text-primary-600 hover:bg-primary-50" :class="urlError ? 'pointer-events-none opacity-50' : ''">
              <AppIcon name="external" :size="16" /> Test the link
            </a>
          </div>
          <ul class="space-y-1.5 rounded-lg bg-canvas p-3 text-sm text-ink-soft">
            <li><b class="font-medium text-ink">Built for outdoors:</b> high error correction, so it still scans when up to 30% is dirty, faded or folded. Pure black on white with the standard white border.</li>
            <li><b class="font-medium text-ink">Size by distance:</b> the QR code should be at least <b class="font-medium text-ink">1/10 of the scanning distance</b>. Read from 3 m away → at least 30 cm wide; from 5 m → 50 cm.</li>
            <li><b class="font-medium text-ink">Banner</b>: pick a ready-made size (36 × 72 in tarpaulin, 80 × 200 cm roll-up…) or <b class="font-medium text-ink">Custom size</b> for any tall banner; the layout adapts. Tell the printer to print it at 100%.</li>
            <li><b class="font-medium text-ink">PNG or PDF?</b> Most tarpaulin shops take the PNG. Use the <b class="font-medium text-ink">PDF</b> if they ask for one: the same image on a page that is exactly the banner size, so it can't be scaled wrong.</li>
            <li><b class="font-medium text-ink">Banner 2 × 3 ft</b>: 3600 × 5400 px at 150 dpi. The printer can enlarge it for a bigger tarp.</li>
            <li><b class="font-medium text-ink">QR only (SVG)</b>: give this to the printer if they make their own layout. It stays sharp at any size.</li>
            <li>Ask for <b class="font-medium text-ink">matte</b> tarpaulin if possible (glossy reflects sunlight), don't let the printer change the colours or crop the white border, and <b class="font-medium text-ink">scan the printed proof</b> before the full run.</li>
          </ul>
          <button type="button" class="text-sm font-medium text-ink-muted hover:text-ink" @click="reset">Reset to default</button>
        </div>

        <!-- Previews -->
        <div class="space-y-6">
          <div>
            <p class="mb-2 text-sm font-medium text-ink-soft">Banner preview · {{ sizeLabel }}</p>
            <div class="mx-auto max-w-[200px] overflow-hidden rounded-lg bg-canvas shadow-md ring-1 ring-line" :style="{ aspectRatio: sizeProblem ? '2 / 5' : `${+size.w} / ${+size.h}` }">
              <img v-if="rollupPreview" :src="rollupPreview" alt="Preview of the roll-up banner" class="block h-full w-full" />
              <div v-else class="flex h-full items-center justify-center text-xs text-ink-muted">{{ urlError ? 'Fix the link' : sizeProblem ? 'Fix the size' : 'Drawing…' }}</div>
            </div>
          </div>
        <div>
          <p class="mb-2 text-sm font-medium text-ink-soft">A4 poster preview</p>
          <div class="mx-auto flex aspect-[210/297] max-w-[320px] flex-col items-center justify-center rounded-lg bg-surface p-5 text-center text-ink shadow-md ring-1 ring-line">
            <img src="/tcc-logo.png" alt="" class="mb-2 h-10 w-10 rounded-full" />
            <span class="rounded-full bg-primary-700 px-2.5 py-1 text-[10px] font-semibold text-white">Campus map &amp; directions</span>
            <p class="mt-2 text-xl leading-tight font-bold text-navy">{{ form.title }}</p>
            <span class="mt-1.5 block h-0.5 w-6 rounded-full bg-accent-500" aria-hidden="true" />
            <p class="mt-1.5 text-xs text-ink-soft">{{ form.subtitle }}</p>
            <div class="mt-3 w-[56%] rounded-lg border-[3px] border-primary-500 p-1">
              <div v-if="svg" class="[&>svg]:block [&>svg]:h-auto [&>svg]:w-full" v-html="svg" />
              <div v-else class="flex aspect-square items-center justify-center text-xs text-danger-600">Fix the link</div>
            </div>
            <p class="mt-3 text-[10px] text-ink-muted">or open {{ shortUrl }}</p>
            <p class="mt-0.5 text-[11px] font-semibold">{{ form.footer }}</p>
          </div>
        </div>
        </div>
      </div>
    </section>
  </div>
</template>
