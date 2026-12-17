import { createApp, h, ref } from "vue";
import Carousel from "../../../components/Carousel/Carousel.vue";
import Card from "../../../components/Card/Card.vue";

export function mountCarousel(target: HTMLElement) {
  createApp({
    setup() {
      const count = ref(0);
      return () => h(Carousel, {
        label: "Featured content",
        roleDescription: "carousel",
        rotationStartLabel: "Start slide rotation",
        rotationStopLabel: "Stop slide rotation",
        slideRoleDescription: "slide",
        slidePositionLabel: "{index} of {count}",
        previousSlideLabel: "Previous slide",
        nextSlideLabel: "Next slide",
        chooseSlideLabel: "Choose slide",
        slides: ["First", "Second", "Third"], duration: null,
      }, () =>
        ["First", "Second", "Third"].map(label => h(Card, {}, () =>
          h("button", { "data-content": label, onClick: () => count.value++ },
            label === "First" ? `First ${count.value}` : label))));
    },
  }).mount(target);
}
