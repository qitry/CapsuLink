<script setup vapor lang="ts">
import { RouterLink, RouterView } from 'vue-router/experimental/vapor'
</script>

<template>
  <div class="min-h-screen bg-stone-50 text-stone-800">
    <header class="border-b border-stone-200/80 bg-stone-50/80 backdrop-blur">
      <div class="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <RouterLink to="/" class="flex items-center gap-3">
          <span
            class="flex h-9 w-9 items-center justify-center rounded-2xl bg-stone-900 text-sm font-semibold text-stone-50"
          >
            CL
          </span>
          <span class="text-base font-semibold tracking-tight">CapsuLink</span>
        </RouterLink>
        <span class="text-xs text-stone-500">Vue 3.6 Vapor · Hono · LibSQL</span>
      </div>
    </header>

    <main class="mx-auto max-w-5xl px-6 py-12">
      <RouterView v-slot="{ Component }">
        <component :is="Component" />
      </RouterView>
    </main>
  </div>
</template>
