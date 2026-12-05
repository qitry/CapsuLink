<script setup vapor lang="ts">
import { RouterLink } from 'vue-router/experimental/vapor'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()
</script>

<template>
  <section class="grid min-h-[50vh] place-items-center text-center">
    <div>
      <p class="text-xs font-medium tracking-[0.18em] text-neutral-500">404</p>
      <h1 class="mt-3 text-2xl font-semibold tracking-tight text-neutral-950">
        {{ t('page.notFoundTitle') }}
      </h1>
      <p class="mt-2 text-sm text-neutral-600">{{ t('page.notFoundBody') }}</p>
      <RouterLink
        to="/"
        class="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-neutral-950 px-4 text-xs font-semibold text-white transition hover:bg-neutral-800"
      >
        {{ t('page.backHome') }}
      </RouterLink>
    </div>
  </section>
</template>
