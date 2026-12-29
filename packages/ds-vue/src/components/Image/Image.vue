<script setup lang="ts">
// @generated:start imports
import { computed } from "vue";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type ImageAspectRatio = "square" | "video" | "photo" | "wide" | "portrait";
export type ImageObjectFit = "cover" | "contain" | "fill" | "scale-down" | "none";
export type ImageLoading = "lazy" | "eager";
export type ImageRadius = "none" | "sm" | "md" | "lg" | "full";

function fsdsImageError(target: EventTarget | null, primary: string | undefined, fallback: string | undefined): void {
  const image = target as HTMLImageElement | null;
  if (!image || !fallback) return;
  // An active candidate set wins over src. Keep src intact so removing
  // the set restores the original source, including after a failed retry.
  if (image.srcset.trim()) {
    let url: string;
    try { url = new URL(fallback, image.baseURI).href; } catch { return; }
    const candidate = url + " 1x";
    if (image.currentSrc !== url && image.srcset !== candidate) image.srcset = candidate;
    return;
  }
  if (!primary || primary === fallback || image.getAttribute("src") !== primary) return;
  image.setAttribute("src", fallback);
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  src?: string;
  alt: string;
  width?: number;
  height?: number;
  aspectRatio?: ImageAspectRatio;
  objectFit?: ImageObjectFit;
  objectPosition?: string;
  loading?: ImageLoading;
  sizes?: string;
  radius?: ImageRadius;
  showPlaceholder?: boolean;
  fallbackSrc?: string;
  size?: string;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  showPlaceholder: undefined,
});
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "image",
  props.radius ? `image--radius-${props.radius}` : null,
  props.size ? `image--size-${props.size}` : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <img :class="classNames" @error="fsdsImageError($event.currentTarget, props.src, props.fallbackSrc)" :srcset="$attrs.srcset as string | undefined" :src="props.src" :alt="props.alt" :width="props.width" :height="props.height" :loading="props.loading" :sizes="props.sizes" :style="{ '--fsds-image-prop-aspect-ratio': (props.aspectRatio === 'square' ? '1 / 1' : (props.aspectRatio === 'video' ? '16 / 9' : (props.aspectRatio === 'photo' ? '4 / 3' : (props.aspectRatio === 'wide' ? '21 / 9' : (props.aspectRatio === 'portrait' ? '2 / 3' : 'auto'))))), '--fsds-image-prop-object-fit': props.objectFit, '--fsds-image-prop-object-position': props.objectPosition }" :data-testid="props.dataTestid" data-fsds-component="image" data-fsds-box="" />
</template>
