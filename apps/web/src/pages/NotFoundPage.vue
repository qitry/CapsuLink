<script setup vapor lang="ts">
import { RouterLink } from 'vue-router/experimental/vapor'
</script>

<template>
  <section class="grid min-h-[50vh] place-items-center text-center">
    <div>
      <p class="text-sm font-medium uppercase tracking-[0.2em] text-stone-400">404</p>
      <h1 class="mt-4 text-3xl font-semibold tracking-tight text-stone-900">这里没有胶囊</h1>
      <p class="mt-3 text-sm text-stone-500">你访问的页面不存在，或者已经被移动。</p>
      <RouterLink
        to="/"
        class="mt-8 inline-flex rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-700"
      >
        返回首页
      </RouterLink>
    </div>
  </section>
</template>
