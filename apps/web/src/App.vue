<script setup vapor lang="ts">
import { RouterLink, RouterView } from 'vue-router/experimental/vapor'
import { useAdminSession } from './composables/useAdminSession'
import { useI18n } from './composables/useI18n'

const { t, toggle } = useI18n()
const { authed, config, signOut } = useAdminSession()
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white text-neutral-950">
    <header class="border-b border-neutral-200">
      <div class="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6">
        <RouterLink to="/" class="flex items-center gap-2.5">
          <span
            class="flex h-8 w-8 items-center justify-center rounded-md bg-neutral-950 text-xs font-bold text-white"
          >
            CL
          </span>
          <span class="text-base font-semibold tracking-tight">CapsuLink</span>
        </RouterLink>
        <div class="flex items-center gap-2">
          <button
            v-if="authed && config?.authRequired"
            type="button"
            class="inline-flex h-9 min-w-[4rem] shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-400"
            @click="signOut"
          >
            {{ t('admin.logout') }}
          </button>
          <button
            type="button"
            class="inline-flex h-9 min-w-[5rem] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-400"
            @click="toggle"
          >
            <i class="hm-keyboard-language text-sm" aria-hidden="true"></i>
            {{ t('app.language') }}
          </button>
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
      <RouterView v-slot="{ Component }">
        <component :is="Component" />
      </RouterView>
    </main>
  </div>
</template>
