<script setup lang="ts">
import type { Language } from '~/composables/useLanguage'
import { CARD_HOVER_INKS } from '~/utils/badgeColors'

const showSplash = useSplashVisible()

// Light/dark theme (SiteFooter's toggle) — on <html> so main.css's
// `:root[data-theme='dark']` token block applies to the whole page,
// splash included.
const colorMode = useColorMode()
// The theme used to be kept in a cookie (decode-theme): cleared from browsers
// that still have it.
onMounted(() => { document.cookie = 'decode-theme=; Max-Age=0; path=/; SameSite=Lax' })

// Site-wide head/SEO defaults — each page overrides title/description/
// image through usePageSeo(). `lang` follows the URL's language, so the
// server-rendered HTML always declares the language it was asked for. The
// canonical is the path alone: query strings (?q=, filters) never create
// separate pages.
const language = useLanguage()
const { public: { siteUrl } } = useRuntimeConfig()
const route = useRoute()
// A /fr/ page with no translation shows the same English text as the original,
// so it points search engines there. A translated one is its own page, with
// each language naming the other (hreflang). See server/utils/publicPages.ts.
const frenchPaths = useState<string[]>('french-paths', () => [])
await callOnce('french-paths', async () => {
  frenchPaths.value = await $fetch<string[]>('/api/french-paths').catch(() => [])
})
const hasFrench = computed(() => frenchPaths.value.includes(route.path))
const urlIn = (lang: Language) => new URL(pathInLanguage(route.path, lang), siteUrl).href
const seoUrl = useSeoUrl()
const canonicalUrl = computed(() => seoUrl(route.path))
const siteTitle = computed(() => SITE_TITLE[language.value] ?? SITE_TITLE.en)
const siteDescription = computed(() => SITE_DESCRIPTION[language.value] ?? SITE_DESCRIPTION.en)

useHead({
  htmlAttrs: { 'data-theme': colorMode, lang: language },
  titleTemplate: (title) => {
    if (!title) return siteTitle.value
    return title.length + META_TITLE_BRAND.length <= 60 ? `${title}${META_TITLE_BRAND}` : title
  },
  link: () => [
    { rel: 'canonical', href: canonicalUrl.value },
    ...(hasFrench.value
      ? [
          { rel: 'alternate', hreflang: 'en', href: urlIn('en') },
          { rel: 'alternate', hreflang: 'fr', href: urlIn('fr') },
          { rel: 'alternate', hreflang: 'x-default', href: urlIn('en') },
        ]
      : []),
    // Follows the browser's light/dark setting, not the site's toggle: white on a dark
    // tab bar, black on a light one. The SVG does it on its own; the PNGs are for
    // browsers without SVG icons (/favicon.ico for those that ask for it by name).
    // ?v: browsers keep favicons in a cache of their own that a reload doesn't
    // clear, so bump it whenever the icons change.
    { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon.png?v=7', media: '(prefers-color-scheme: light)' },
    { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-dark.png?v=7', media: '(prefers-color-scheme: dark)' },
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg?v=7' },
    { rel: 'apple-touch-icon', href: '/apple-touch-icon.png?v=6' },
  ],
})
// The preview for a shared link: a page with its own image overrides it
// (usePageSeo), any other falls back to this one. Link previews need the
// full URL, not a path.
useSeoMeta({
  description: siteDescription,
  ogSiteName: 'DE.CO.DE',
  ogType: 'website',
  ogTitle: siteTitle,
  ogDescription: siteDescription,
  ogUrl: canonicalUrl,
  ogLocale: () => (language.value === 'fr' ? 'fr_CH' : 'en_US'),
  ogImage: new URL('/og-image.png?v=3', siteUrl).href,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'DE.CO.DE, an open multimedia guide exploring disinformation',
  twitterCard: 'summary_large_image',
})

// Always visible (KeywordsPanel, below) on these — not on the /keywords
// lists or individual tool pages, which weren't asked for. Still gated
// on !showSplash too: '/' matches this list, but shouldn't show the panel
// until the splash itself is dismissed. /guide and /resources are prefix
// matches (not just the exact list/index route) — an article or resource
// detail page (DetailPanelChrome.vue) should show it too, half-viewport
// same as the lists.
const KEYWORDS_PANEL_EXACT_ROUTES = ['/', '/tools', '/about', '/search']
const KEYWORDS_PANEL_PREFIX_ROUTES = ['/guide', '/resources', '/about']
const showKeywordsPanel = computed(() => {
  if (showSplash.value) return false
  if (KEYWORDS_PANEL_EXACT_ROUTES.includes(route.path)) return true
  // A keyword opens beside the panel, like a resource (/keywords/concepts/x).
  if (/^\/keywords\/[^/]+\/[^/]+/.test(route.path)) return true
  return KEYWORDS_PANEL_PREFIX_ROUTES.some((p) => route.path === p || route.path.startsWith(`${p}/`))
})

// SiteIndexBar's own "Reading mode" toggle — shrinks KeywordsPanel to
// 25vw (that component) and lets .app-content's own margin-left follow it
// down from 50vw to match, below.
const readingMode = useReadingMode()

// Splash -> home draw-in (pages/index.vue): the middle line, gone with
// the rest of the splash grid, draws back in from its centre at the
// keywords panel's right edge, then fades once the panel is complete.
const introTransition = useIntroTransition()

// /about shows TeamPanel (the about page's own "Équipes" field) in the
// same fixed half-viewport slot KeywordsPanel otherwise occupies there —
// never both at once.
const isAboutPage = computed(() => route.path === '/about' || route.path.startsWith('/about/'))

// Mobile's INDEX/MENU toggles (SiteIndexBar.vue/SiteNav.vue) — reset on
// every navigation so arriving at a new page always shows its content
// first, never leaving a visitor stuck on the previous page's index/menu.
// Opening a tool (or leaving one) reskins the chrome in its colors —
// eased over 0.6s while it happens, like the site's other panel moves,
// rather than snapping. Only during the change: hovers keep their own
// quick transitions the rest of the time.
const { theme } = useToolTheme()
const themeShift = ref(false)
let themeShiftTimer: ReturnType<typeof setTimeout> | undefined
watch(() => theme.value?.path, () => {
  // Already cross-fading as a whole (plugins/tool-view-transition.client.ts):
  // easing the colors inside that fade as well would run them late. This
  // stays for the browsers without view transitions.
  if (document.documentElement.classList.contains('vt-tool-fade')) return
  themeShift.value = true
  clearTimeout(themeShiftTimer)
  themeShiftTimer = setTimeout(() => { themeShift.value = false }, 700)
})

const mobileIndexOpen = useMobileIndexOpen()
const mobileMenuOpen = useMobileMenuOpen()
watch(
  () => route.path,
  () => {
    mobileIndexOpen.value = false
    mobileMenuOpen.value = false
  },
)
</script>

<template>
  <div class="app-shell" :class="{ 'is-theme-shift': themeShift }" :style="{ '--scrollbar-thumb': theme?.chromeText }">
    <!-- Hidden defs for the global image duotone treatment (app/assets/css/main.css).
         https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feComponentTransfer -->
    <svg width="0" height="0" style="position: absolute" aria-hidden="true">
      <filter id="duotone-silver">
        <!-- Rec.601 luma weights — a more photographically faithful
             grayscale conversion than a flat average, better preserving
             how skin/fabric/architecture read tonally. -->
        <feColorMatrix
          type="matrix"
          values="0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0     0     0     1 0"
        />
        <!-- Photographic-negative remap, not a fade: each channel's table
             is [highlight-target, shadow-target] — note the REVERSED
             order vs. a plain compression. Input 0 (original black) maps
             to the near-white end; input 1 (original white) maps to the
             darkest end. That's grayscale -> invert -> compress into the
             target band, folded into one continuous linear transform (no
             separate clip/posterize step, so every input luminance still
             maps to a distinct output — full tonal structure survives).
             Endpoints: originally-brightest content -> ~#9fa1a3 (darkest
             negative tone), originally-darkest content -> ~#f4f4f2
             (near-white), 50% luminance -> ~#cacccd. -->
        <feComponentTransfer color-interpolation-filters="sRGB">
          <feFuncR type="table" tableValues="0.95686 0.62353" />
          <feFuncG type="table" tableValues="0.95686 0.63137" />
          <feFuncB type="table" tableValues="0.94902 0.63922" />
        </feComponentTransfer>
      </filter>
      <!-- A drawing's version (main.css, img.is-line-art; useLineArt): the
           same grays, but positive, not a negative: the white ground stays
           the silver's palest (#f4f4f2), the black lines a mid grey
           (#5f6163), so it reads as a drawing, not a dull grey block. -->
      <filter id="duotone-line">
        <feColorMatrix
          type="matrix"
          values="0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0     0     0     1 0"
        />
        <feComponentTransfer color-interpolation-filters="sRGB">
          <feFuncR type="table" tableValues="0.37255 0.95686" />
          <feFuncG type="table" tableValues="0.38039 0.95686" />
          <feFuncB type="table" tableValues="0.38824 0.94902" />
        </feComponentTransfer>
      </filter>
      <!-- Dark mode's version (main.css): same grayscale -> negative, but
           spread over nearly the full range (#e9e9e7 -> #1c1c1c) instead
           of compressed into a pale band — bright negatives on the
           near-black page, as in the DARK MODE mockups. -->
      <filter id="duotone-dark">
        <feColorMatrix
          type="matrix"
          values="0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0     0     0     1 0"
        />
        <feComponentTransfer color-interpolation-filters="sRGB">
          <feFuncR type="table" tableValues="0.91373 0.10980" />
          <feFuncG type="table" tableValues="0.91373 0.10980" />
          <feFuncB type="table" tableValues="0.90588 0.10980" />
        </feComponentTransfer>
      </filter>
      <!-- A guide or tool card's photo on hover (main.css, ToolCard.vue): the
           same negative, from white to a deep shade of the card's own colour
           (badgeColors.ts, cardHoverFilter), one per badge colour: coral,
           teal, purple. The ink is the deep badge colour 45% towards black. -->
      <filter
        v-for="[id, ink] in CARD_HOVER_INKS"
        :id="id"
        :key="id"
        color-interpolation-filters="sRGB"
      >
        <feColorMatrix
          type="matrix"
          values="0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0.299 0.587 0.114 0 0
                  0     0     0     1 0"
        />
        <feComponentTransfer>
          <feFuncR type="table" :tableValues="`1 ${ink[0]}`" />
          <feFuncG type="table" :tableValues="`1 ${ink[1]}`" />
          <feFuncB type="table" :tableValues="`1 ${ink[2]}`" />
        </feComponentTransfer>
      </filter>
      <!-- The About page's partner logo (TeamPanel.vue) at rest: its two
           grays mapped onto the panels' hover brown (#b8a084, the darker
           box exactly, the lighter one a paler step), white kept white. -->
      <filter id="logo-brown" color-interpolation-filters="sRGB">
        <feColorMatrix
          type="matrix"
          values="0.1494 0.2934 0.0570 0 0.5002
                  0.2000 0.3926 0.0762 0 0.3312
                  0.2590 0.5084 0.0987 0 0.1339
                  0      0      0      1 0"
        />
      </filter>
    </svg>

    <template v-if="!showSplash">
      <!-- Mobile only (CSS) — a plain opaque backdrop behind the full
           8.5vh top-chrome strip. SiteNav/SiteIndexBar's own backgrounds
           don't quite cover that whole strip themselves (SiteNav's own
           box starts at `tabTop`, ~1.5vh down, not flush at 0) — normally
           invisible, but app-content/TemplateToolPageLayout's own mobile
           INDEX slide (both translateY past their own top edge) can pass
           behind that uncovered sliver mid-slide without this, showing
           through whatever content was last scrolled behind it. -->
      <div class="mobile-chrome-backdrop" aria-hidden="true" />
      <SiteNav />
      <SiteIndexBar />
      <div v-if="introTransition" class="intro-keep-line" aria-hidden="true" />
      <MobileMenuOverlay v-if="mobileMenuOpen" />
    </template>

    <!-- Without this, app/pages/** (the CMS-driven routes) never render —
         app.vue's own template always wins. The flex:1 wrapper (below) is
         what makes the footer always stay on screen: overflow lives here,
         not on the page body, so long content scrolls in this region
         (behind the footer, once it scrolls that far) instead of pushing
         the footer off the bottom of the viewport. margin-left makes room
         for KeywordsPanel (fixed, so it doesn't push layout on its own)
         when that's showing, so page content isn't hidden under it.
         padding-top does the same for SiteNav + SiteIndexBar — now fixed
         (not pushing this down on their own anymore either), so this has
         to clear them itself, only while they're actually rendered. -->
    <main
      class="app-content"
      :class="{
        'has-keywords-panel': showKeywordsPanel,
        'has-nav': !showSplash,
        'reading-mode': readingMode,
        'mobile-index-open': mobileIndexOpen,
        'is-intro': introTransition,
      }"
    >
      <NuxtPage />
    </main>

    <!-- After the page in the HTML, so its content comes before the keyword
         list for search engines and keyboards. On screen it's fixed on the left. -->
    <TeamPanel v-if="showKeywordsPanel && isAboutPage" />
    <KeywordsPanel v-else-if="showKeywordsPanel" />

    <SiteFooter />
    <!-- ?shapes: the cards' dotted countries' editor (useCardShapes). -->
    <ClientOnly><CardShapesPanel /></ClientOnly>
  </div>
</template>

<style>
/* The splash grid's middle line coming back (see the script comment):
   grows from its centre, holds, fades. Its top 3.5vh crosses the index bar
   in that bar's divider color, so .index-bar-divider arrives as the tip of
   this line. A clip, not scaleY, so that color stop stays put. The delay
   brings the tip into the bar just after the bar's fill has passed the
   middle (SiteIndexBar.vue's index-bar-fill, ~0.77s); any earlier and it
   would be already standing there when the fill reaches it. */
.intro-keep-line {
  position: fixed;
  z-index: 3;
  left: calc(50vw - 0.5px);
  top: 5vh;
  bottom: 0;
  width: 1px;
  background: linear-gradient(var(--color-chrome-divider) 3.5vh, var(--color-ink) 3.5vh);
  animation:
    intro-keep-line-in 0.9s cubic-bezier(0.2, 0.6, 0.3, 1) 0.3s both,
    intro-keep-line-out 0.6s ease 2s both;
  pointer-events: none;
}

@keyframes intro-keep-line-in {
  from {
    clip-path: inset(50% 0 50% 0);
  }

  to {
    clip-path: inset(0 0 0 0);
  }
}

@keyframes intro-keep-line-out {
  to {
    opacity: 0;
  }
}

.app-shell.is-theme-shift :is(.site-nav, .index-bar, .index-bar-divider, .content-divider, .site-footer),
.app-shell.is-theme-shift :is(.site-nav, .index-bar, .site-footer) * {
  transition:
    background-color 0.6s ease,
    color 0.6s ease,
    fill 0.6s ease,
    stroke 0.6s ease,
    border-color 0.6s ease !important;
}

/* html/body need the full viewport height passed down explicitly —
   otherwise a height:100% here has nothing to resolve against, and the
   flex column collapses to its content height instead of the viewport. */
html,
body {
  height: 100%;
}

.app-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  /* Inherited by every scrolling panel inside: brown, or the open tool's own
     color (--scrollbar-thumb, set inline from useToolTheme). */
  scrollbar-color: var(--scrollbar-thumb, var(--color-brand)) transparent;
}

.app-content {
  /* A stacking context of its own — bounds any descendant's z-index
     (a page can set whatever it wants) so nothing inside can ever paint
     above SiteNav/SiteIndexBar/SiteFooter's fixed chrome (z-index 3/4)
     purely by setting a big z-index on itself; it's compared against
     this context's own (lower) level instead. This is what keeps scrolled
     content actually disappearing behind the nav/index bar rather than
     over it. */
  position: relative;
  z-index: 0;
  flex: 1 1 auto;
  /* Without this, a flex item defaults to min-height:auto — tall enough
     to fit its content regardless of the parent's own size — which is
     what would push the footer down instead of scrolling in place. */
  min-height: 0;
  /* The footer is fixed over the bottom of the screen: the scroll area
     stops at its top edge, so nothing can end up hidden under it. */
  margin-bottom: var(--footer-height);
  overflow-y: auto;
  /* Smooth, not an instant jump, when reading mode toggles this margin
     (below) between 50vw and 25vw — matches KeywordsPanel's own width
     transition so the two resize in lockstep. */
  transition: margin-left 0.5s ease;
}

.app-content.has-keywords-panel {
  margin-left: 50%;
}

/* Splash -> home: the panel appears and the content lands straight in
   its half — no margin slide from the left; the home's own content
   builds itself in place instead (HomeHero.vue). */
.app-content.is-intro {
  transition: none;
}

.app-content.has-keywords-panel.reading-mode {
  margin-left: 25%;
}

/* SiteNav (1.5vh top margin + 3.5vh height) + SiteIndexBar (3.5vh) —
   both fixed now, so this is the only thing left accounting for their
   combined height. */
.app-content.has-nav {
  /* A margin, not padding: this element scrolls, and its scrollbar should start
     under the nav, not run behind it. */
  margin-top: 8.5vh;
}

.mobile-chrome-backdrop {
  display: none;
}

@media (max-width: 1150px) {
  /* No split on a phone: no middle line for the splash to hand over. */
  .intro-keep-line {
    display: none;
  }

  .mobile-chrome-backdrop {
    display: block;
    position: fixed;
    top: 0;
    left: 0;
    z-index: 2;
    width: 100%;
    height: 8.5vh;
    background: var(--color-surface);
  }
}

/* No side-by-side split below 1150px — the keywords/team panel (InfoPanel.
   vue's own mobile media query) takes the full screen instead of a 50vw/
   25vw slice beside this. Both become identical fixed, full-screen boxes
   and slide vertically past each other (this one up and out, the panel
   up and into view from below) when the same mobile-index-open state
   toggles — a visible scroll/slide, not an instant display swap. */
@media (max-width: 1150px) {
  .app-content.has-keywords-panel,
  .app-content.has-keywords-panel.reading-mode {
    margin-left: 0;
    /* `bottom` below already clears the footer: the base rule's margin on
       top of it left an empty strip above the footer. */
    margin-bottom: 0;
    margin-top: 0;
    position: fixed;
    top: 8.5vh;
    bottom: var(--footer-height);
    left: 0;
    width: 100%;
    transform: translateY(0);
    transition: transform 0.4s ease;
  }

  .app-content.has-keywords-panel.mobile-index-open {
    transform: translateY(-100%);
    pointer-events: none;
  }
}
</style>
