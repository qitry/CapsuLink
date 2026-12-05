<script setup vapor lang="ts">
import { RouterLink, RouterView } from 'vue-router/experimental/vapor'
</script>

<template>
  <div class="flex min-h-screen flex-col bg-stone-50 text-stone-800">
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
        <span class="text-xs text-stone-500">CapsuShare</span>
      </div>
    </header>

    <main class="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
      <RouterView v-slot="{ Component }">
        <component :is="Component" />
      </RouterView>
    </main>

    <footer class="border-t border-stone-200/80 py-8 text-center text-xs text-stone-400">
      CapsuLink · 把链接和文件收进胶囊
    </footer>
  </div>
</template>
