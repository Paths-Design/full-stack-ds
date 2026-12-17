<script lang="ts">
  import Carousel from "../../../components/Carousel/Carousel.svelte";
  import PageNavigator from "../../../components/PageNavigator/PageNavigator.svelte";
  import { carouselCopy, carouselLabels, pageLabels } from "../../../../../ds-react/src/primitives/hooks/__tests__/messages.contract";
  import { useFsdsMessages, setFsdsMessages, type FsdsMessageCatalog } from "../../messages.js";

  interface Props {
    catalog?: FsdsMessageCatalog;
    subject: "carousel" | "page-navigator";
    label?: string;
    pages?: string[];
  }

  let { catalog, subject, label, pages = [] }: Props = $props();
  // A getter, so a catalog prop change reaches consumers.
  setFsdsMessages(() => catalog ?? {});
  const text = useFsdsMessages("Carousel", carouselCopy);
  const pageText = useFsdsMessages("PageNavigator", { pageCount: "of {count}" });
</script>

{#if subject === "carousel"}
  <Carousel slides={["one", "two"]} {...carouselLabels(text.current, label)}>
    <div>one</div>
    <div>two</div>
  </Carousel>
{:else}
  <PageNavigator {pages} {...pageLabels(pageText.current.pageCount)} />
{/if}
