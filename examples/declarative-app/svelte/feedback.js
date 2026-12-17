import { mount as render, unmount } from "svelte";
import Feedback from "./Feedback.svelte";

export function mount(target,tree,close) {
  const component = render(Feedback,{target,props:{tree,close}});
  return () => unmount(component);
}
