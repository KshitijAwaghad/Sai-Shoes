import { useRef, useState } from "react";
import { chapters } from "../data/chapters";
import { localImage, photoAlt } from "../store/catalogue";
import { Icon } from "./Brand";
import PhotoPlaceholder from "./PhotoPlaceholder";
import ShopDialog from "./ShopDialog";

function viewsFor(product, variant) {
  const views = (variant?.images ?? []).filter(localImage).map((src, i) => ({
    src, label: i ? "View " + (i + 1) : "Side", alt: photoAlt(product, src),
  }));
  // Derive the extra views at read time so existing local catalogues get them too.
  const chapter = chapters.find((c) => c.productId === product.id && c.color === variant?.color);
  const base = "/products/" + product.id;
  if (chapter && views[0]?.src === base + ".webp") {
    views.push(
      { src: base + "-top.webp", label: "Top", alt: product.name + " from above" },
      { src: base + "-sole.webp", label: "Outsole", alt: product.name + " tread" },
      { src: chapter.image + "-wide.webp", thumb: chapter.image + "-thumb.webp",
        label: "On foot", alt: chapter.alt, focus: "right center" },
    );
  }
  return views;
}

export default function Gallery({ product, variant, children }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [failed, setFailed] = useState([]);
  const thumbs = useRef(null);
  const views = viewsFor(product, variant).filter((v) => !failed.includes(v.src));
  const current = views[index] ?? views[0];
  const count = views.length;
  const position = views.indexOf(current);

  function move(next) {
    const to = (next + count) % count;
    setIndex(to);
    if (thumbs.current?.contains(document.activeElement)) thumbs.current.children[to].focus();
  }
  function onKey(event) {
    // Leave the scrollable close-up's native keyboard panning intact.
    if (event.target.classList.contains("zoom-window") ||
        count < 2 || event.altKey || event.ctrlKey || event.metaKey) return;
    const keys = { ArrowLeft: position - 1, ArrowRight: position + 1, Home: 0, End: count - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    move(keys[event.key]);
  }
  function centerZoom(event) {
    const frame = event.currentTarget.parentElement;
    frame.scrollTo((frame.scrollWidth - frame.clientWidth) * (current.focus ? .85 : .5),
      (frame.scrollHeight - frame.clientHeight) / 2);
  }
  function fail(src) {
    setFailed((list) => [...list, src]);
    setIndex(0);
    setZoom(false);
  }

  return (
    <section aria-label="Product photos" className="gallery" onKeyDown={onKey}>
      <div className={product.category === "Boots" ? "gallery-stage tall-pair" : "gallery-stage"}>
        {children}
        {current ? <button className="open-photo" aria-label={"Zoom · " + current.alt} aria-haspopup="dialog"
          onClick={() => setZoom(true)}>
          <img src={current.src} alt={current.alt} style={{ objectPosition: current.focus }}
            fetchpriority="high" onError={() => fail(current.src)} />
          <span><Icon name="zoom" /></span>
        </button> : <PhotoPlaceholder product={product} />}
      </div>
      {count > 1 && <div className="gallery-strip">
        <div ref={thumbs} className="thumbs">{views.map((view, i) => (
          <button key={view.src} aria-pressed={position === i} aria-label={view.label} onClick={() => move(i)}>
            <img src={view.thumb ?? view.src} alt="" onError={() => fail(view.src)} />
          </button>
        ))}</div>
        <span role="status">{position + 1} / {count}</span>
      </div>}
      {zoom && current && <ShopDialog title={product.name + " · " + current.label} className="zoom"
        onClose={() => setZoom(false)}>
        <div className="zoom-window" tabIndex={0} aria-label="Pan enlarged photo" role="region">
          <img key={current.src} src={current.src} alt={current.alt} onLoad={centerZoom} onError={() => fail(current.src)} />
        </div>
        {count > 1 && <div className="zoom-nav">
          <button className="text-btn" onClick={() => move(position - 1)}>← Previous</button>
          <span role="status">{position + 1} / {count}</span>
          <button className="text-btn" onClick={() => move(position + 1)}>Next →</button>
        </div>}
      </ShopDialog>}
    </section>
  );
}
