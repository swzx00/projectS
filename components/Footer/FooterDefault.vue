<script setup lang="ts">
// 年份用 useState 由 SSR 算好傳給 client，避免跨年前後（台灣 12/31 16:00 起，server 的 UTC 還是前一年）
// server 與 client 算出不同年份造成 hydration mismatch
const currentYear = useState('footer-year', () => new Date().getFullYear())
</script>

<template>
  <footer class="relative z-10 h-auto w-full max-w-full bg-gray-950 px-4 py-4 sm:h-16 sm:px-8 print:!hidden">
    <div class="mx-auto flex w-full max-w-full flex-col flex-nowrap items-start justify-center gap-2 sm:items-center">
      <p
        class="text-start align-baseline font-Fira text-sm font-thin leading-normal tracking-tighter text-slate-50 sm:text-center"
      >
        Produced by swzx00 (Chia-Cheng, Lin @ {{ currentYear }})
      </p>
      <span
        class="text-start align-baseline font-Fira text-xs font-thin leading-none tracking-tighter text-slate-200 sm:text-center"
      >
        Recommended best browsers: Google Chrome, Safari, Firefox.</span
      >
    </div>
  </footer>
  <FooterGoTop></FooterGoTop>
</template>

<style scoped></style>
