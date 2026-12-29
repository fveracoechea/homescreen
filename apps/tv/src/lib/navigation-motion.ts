export function allowsNavigationMotion(view: Window) {
  return (
    !view.document.documentElement.hasAttribute("data-webos") &&
    view.matchMedia("(prefers-reduced-motion: no-preference)").matches
  );
}
