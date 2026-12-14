/** Native modal dialogs occupy the browser top layer; z-index cannot cross it. */
export function overlayHost(): Element {
  return [...document.querySelectorAll('dialog:modal')].at(-1) ?? document.fullscreenElement ?? document.body
}
