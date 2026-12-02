<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useSingleDataFetch } from '~/composables/useSingleDataFetch'
import { toMetaDescription } from '~/composables/articleSeo'
import type { DataCard } from '~/composables/interface'

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))

// useAsyncData：SSR 時在 server 抓文章並輸出內容（SEO），client hydration 直接沿用，不會重複請求
// key 隨 ID 改變，換文章時重新抓取
const { data, pending } = await useAsyncData(
  () => `dataCard:${id.value}`,
  () => useSingleDataFetch(id.value),
)

// 無效 ID、後端 400／404、dataCard 為 null：導向 404 頁（server 端回 302）
if (data.value?.notFound) {
  await navigateTo('/error404')
}
watch(
  () => data.value?.notFound,
  (notFound) => {
    if (notFound) navigateTo('/error404')
  },
)

// 500、網路錯誤等：留在原頁顯示錯誤訊息
const error = computed(() => (data.value?.error && !data.value.notFound ? new Error(data.value.error) : null))
const item = computed<DataCard | null>(() => {
  // 單篇 API 的 dataCard 是物件（ResponseData 的型別是列表用的陣列）
  const card = data.value?.data?.dataCard as unknown as DataCard | null | undefined
  return data.value?.notFound ? null : (card ?? null)
})
const dataLoaded = computed(() => !pending.value)

useHead(() => {
  if (!item.value) return {}
  const title = `${item.value.title} | 林家丞 作品集`
  const description = toMetaDescription(item.value.content)
  return {
    title,
    meta: [
      { name: 'title', content: title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
    ],
  }
})

usePageLoading(pending)

definePageMeta({
  middleware: ['loading'],
  waitForData: true,
})
</script>

<template>
  <div
    class="h-full max-h-full w-full max-w-full before:fixed before:left-0 before:top-0 before:block before:h-full before:bg-white/30 before:backdrop-blur-sm before:content-[''] before:lg:w-[150px] before:xl:w-[175px] before:2xl:w-[200px]"
  >
    <div
      class="relative z-0 ml-auto mr-0 h-auto min-h-[calc(100dvh-8rem)] w-full max-w-full overflow-hidden lg:max-w-[calc(100%-150px)] xl:max-w-[calc(100%-175px)] 2xl:max-w-[calc(100%-200px)]"
    >
      <div class="min-h-[calc(100dvh-8rem)] w-full bg-gray-200">
        <p
          v-if="dataLoaded && pending"
          class="my-auto flex h-full min-h-[calc(100dvh-8rem)] flex-wrap content-center items-center justify-center gap-2 px-4 text-lg text-black sm:flex-nowrap"
        >
          <Icon class="text-lg" name="line-md:loading-twotone-loop" size="20" title="Loading" alt="Loading" />
          資料載入中...
        </p>
        <p
          v-if="dataLoaded && error"
          class="my-auto flex h-full min-h-[calc(100dvh-8rem)] flex-wrap content-center items-center justify-center gap-2 px-4 text-lg text-black sm:flex-nowrap"
        >
          <Icon class="text-lg" name="material-symbols:error" size="20" title="Error" alt="Error" />
          載入資料時出現錯誤：<span class="inline text-red-600 sm:block">{{ error }}</span>
        </p>
        <PortfolioDetail :item="item" :data-loaded="dataLoaded" :pending="pending" :error="error"></PortfolioDetail>
      </div>
    </div>
  </div>
</template>

<style scoped>
.article br {
  display: block;
  height: 1rem;
  margin-bottom: 1rem;
}
</style>
