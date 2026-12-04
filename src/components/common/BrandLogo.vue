<template>
  <span class="inline-flex items-center gap-2 shrink-0" :class="compact ? 'gap-1.5' : ''">
    <img
      src="/assets/tlttool-brand.png"
      alt="Logo TLTTool.com"
      width="1035"
      height="389"
      :class="compact ? 'h-7 w-[74px] object-contain' : 'h-6 w-14 object-contain sm:h-10 sm:w-[106px]'"
    />
    <span :class="[compact ? 'text-sm' : 'text-sm sm:text-xl', dark ? 'text-white' : 'text-sky-700']" class="font-bold whitespace-nowrap">TLTTool.com</span>
  </span>
</template>

<script setup lang="ts">
defineProps<{ compact?: boolean; dark?: boolean }>()
</script>
