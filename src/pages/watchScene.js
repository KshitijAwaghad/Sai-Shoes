// Watch the browser's chosen <picture> source so a resize can supersede a decode.
export function watchScene(image, ready, failed) {
  let generation = 0;

  function stop() {
    generation++;
    image.removeEventListener("load", load);
    image.removeEventListener("error", error);
  }

  function error() {
    stop();
    failed();
  }

  async function load() {
    const id = ++generation;
    const source = image.currentSrc;
    try {
      if (image.decode) await image.decode();
    } catch {
      if (id === generation && source === image.currentSrc && image.complete) error();
      return;
    }

    if (id !== generation || source !== image.currentSrc || !image.complete) return;
    if (!image.naturalWidth) return error();
    stop();
    ready();
  }

  image.addEventListener("load", load);
  image.addEventListener("error", error);
  if (image.complete && image.currentSrc) load();
  return stop;
}
