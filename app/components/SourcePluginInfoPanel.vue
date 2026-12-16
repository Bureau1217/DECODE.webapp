<script setup lang="ts">
// Right panel for the Source Reliability tool — static install instructions
// plus the extension's Chrome Web Store screenshot. "Download extension"
// links to the tool's own `url` content field (its store listing).
defineProps<{
  title: string
  url?: string
}>()

const steps = [
  'Go to chromewebstore.google.com in Chrome.',
  'Search for "DE.CO.DE Plug In".',
  'Open its page and click "Add to Chrome".',
  'Click "Add extension" to confirm the permissions pop-up.',
  'Find the icon next to the address bar (or pin it via the puzzle-piece menu) to use it.',
]
</script>

<template>
  <!-- The same layout as an opened resource (TemplateRessource.vue), in
       the tool's purple instead of brown: title box (with the store
       screenshot above the title), the action between two rules,
       then the steps as the body. -->
  <article class="src-info">
    <header class="src-info-header">
      <!-- The extension's Chrome Web Store screenshot: its trust scores beside
           Google's results, in the plugin's own lilac, so kept out of the
           site's duotone (no-duotone). -->
      <img
        class="src-demo no-duotone"
        src="/tool-visuals/extension-store.jpg"
        width="1280"
        height="800"
        alt="The DE.CO.DE extension in Google search results: a trust score beside each source"
      >
      <h1 class="src-info-title text-h1"><DecipherText :text="title" grow :grow-max="1" /></h1>
      <div class="src-info-meta">
        <span class="src-info-type text-tag">Browser extension</span>
      </div>
    </header>

    <TemplateDividerBand color="var(--tool-sourcerel-accent)">
      <a
        v-if="url"
        :href="url"
        target="_blank"
        rel="noopener"
        class="src-info-action-btn text-label"
      >
        Download extension
      </a>
      <span v-else class="src-info-action-btn text-label is-disabled" title="Not published to the Chrome Web Store yet">
        Download extension
      </span>
    </TemplateDividerBand>

    <TemplateDetailBody color="var(--tool-sourcerel-accent-deep)">
      <ol class="src-steps">
        <li v-for="step in steps" :key="step">{{ step }}</li>
      </ol>
    </TemplateDetailBody>
  </article>
</template>

<style scoped>
/* Every rule down to .src-info-action-btn mirrors TemplateRessource.vue's
   own, only recolored: --color-brand-about -> the tool's deep purple,
   --color-brand-resources -> its light purple. */
.src-info {
  padding-bottom: 40px;
}

/* At least the resource's 32vh — taller only by what the preview needs. */
.src-info-header {
  min-height: 32vh;
  box-sizing: border-box;
  padding-top: 24px;
  padding-bottom: 24px;
  display: grid;
  /* Preview, title, chip — stacked and centered together in the box
     (not the resource's 1fr/auto/1fr, built around a title alone). */
  grid-template-rows: auto auto auto;
  align-content: center;
  justify-items: center;
  padding-left: 8%;
  padding-right: 8%;
  text-align: center;
}

.src-info-meta {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.src-info-title {
  margin: 0;
  color: var(--tool-sourcerel-accent-deep);
}

.src-info-type {
  display: inline-block;
  margin-top: 16px;
  padding: 2px;
  background: var(--tool-sourcerel-accent);
  color: var(--color-ink);
}

.src-info-action-btn {
  display: inline-block;
  margin: auto;
  background: var(--color-surface);
  color: var(--tool-sourcerel-accent-deep);
  border: 1px solid var(--tool-sourcerel-accent-deep);
  padding: 14px 24px;
  text-decoration: none;
  cursor: pointer;
}

.src-info-action-btn.is-disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* The body's steps: its own text size and spacing, numbered. */
.src-steps {
  margin: 0;
  padding-left: 1.3em;
}

.src-steps li + li {
  margin-top: 0.4em;
}

/* The store screenshot above the title. */
.src-demo {
  display: block;
  width: min(100%, 480px);
  height: auto;
  margin: 0 auto 48px;
  border: 1px solid var(--color-ink);
}
</style>
