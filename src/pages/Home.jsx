import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Brand";
import CityTabs from "../components/CityTabs";
import useChapterSwitch from "./useChapterSwitch";
import ProductCard from "../components/ProductCard";
import { resolveChapters } from "../data/chapters";
import { useStore } from "../context/StoreContext";
import { available } from "../store/catalogue";
import { money, unitPrice } from "../store/pricing";

const number = (value) => String(value).padStart(2, "0");

function Scene({ chapter, stage, imageRef, onFinish, onError }) {
  const { image, alt, wideFocus, portraitFocus } = chapter;
  return (
    <picture className="scene" data-stage={stage} aria-hidden={stage === "pending" || stage === "previous"}
      onAnimationEnd={onFinish} style={{ "--wide-focus": wideFocus, "--portrait-focus": portraitFocus,
        "--wide-scale": chapter.wideScale, "--portrait-scale": chapter.portraitScale }}>
      <source media="(max-width: 699px)" type="image/avif" srcSet={image + "-portrait.avif"} width="900" height="1200" />
      <source media="(max-width: 699px)" type="image/webp" srcSet={image + "-portrait.webp"} width="900" height="1200" />
      <source type="image/avif" srcSet={image + "-wide.avif"} />
      <img ref={imageRef} src={image + "-wide.webp"} width="1774" height="887" alt={alt} fetchpriority="high"
        onError={onError} />
    </picture>
  );
}

function PairShelf({ chapter, products }) {
  const [allSizes, setAllSizes] = useState(false);
  const sizes = allSizes ? [...new Set(products.flatMap((item) =>
    item.variants.filter(available).map((v) => v.size)))].sort((a, b) => a - b) : chapter.sizes;
  return (
    <section className="edit" aria-labelledby="edit-title">
      <div className="edit-heading">
        <h2 id="edit-title">{chapter.occasion} in {chapter.city}</h2>
        <Link to={chapter.url}>View all <Icon name="arrow" /></Link>
      </div>
      <div className="pair-grid">
        {chapter.shelf.map((product) => <ProductCard key={product.id} product={product} shelf />)}
      </div>
      <div className="size-strip">
        <h2>Shop by size</h2>
        <div className="size-scope" role="group" aria-label="Size selection range">
          <button aria-pressed={!allSizes} onClick={() => setAllSizes(false)}>{chapter.occasion}</button>
          <button aria-pressed={allSizes} onClick={() => setAllSizes(true)}>All pairs</button>
        </div>
        <div className="size-links">
          {sizes.map((size) => (
            <Link key={size} aria-label={(allSizes ? "All pairs" : chapter.occasion) + " in size " + size}
              to={(allSizes ? "/shop?" : chapter.url + "&") + "size=" + size}>{size}</Link>
          ))}
          {!sizes.length && <span>All sizes sold out</span>}
        </div>
      </div>
    </section>
  );
}

export default function Home({ products }) {
  const { chapterPicks } = useStore();
  const chapters = useMemo(() => resolveChapters(products, chapterPicks), [products, chapterPicks]);
  const scene = useChapterSwitch(chapters);
  const { active, previous, pending, notice } = scene;
  if (!active) {
    return (
      <section className="section container">
        <h1>India on foot.</h1>
        <Link className="shop-action" to="/shop">Shop all <Icon name="arrow" /></Link>
        <div className="pair-grid">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </section>
    );
  }

  const { featured, city, time, url, cta } = active;
  const direction = chapters.indexOf(previous) < chapters.indexOf(active) ? "forward" : "backward";
  return (
    <div className="campaign">
      <section className="opening" aria-label="One day across India">
        <CityTabs chapters={chapters} active={active} pending={pending} onSelect={scene.select} />
        <div className="billboard" role="tabpanel" aria-labelledby={"tab-" + active.slug} id="city-scene">
          {previous && !scene.broken && <Scene key={previous.slug} chapter={previous} stage="previous" />}
          {!scene.broken && <Scene key={active.slug} chapter={active} stage={previous ? direction : "current"}
            onFinish={scene.finish} onError={scene.markBroken} />}
          {pending && <Scene key={pending.slug} chapter={pending} stage="pending" imageRef={scene.nextImage} />}
          <div className="scene-notice" role="status">
            {scene.broken && !notice && <>
              <span>Scene unavailable</span>
              <button className="text-btn" onClick={scene.retry}>Retry</button>
            </>}
            {notice && <>
              <span>{notice.city} {scene.failed ? "photo unavailable" : "is loading…"}</span>
              <Link to={notice.url}>{notice.cta} ↗</Link>
            </>}
          </div>
          <div className="campaign-copy">
            <p className="dateline" aria-live="polite" aria-atomic="true">
              <span>{number(chapters.indexOf(active) + 1)} / {number(chapters.length)}</span>
              <span>{city} · <time>{time}</time></span>
            </p>
            <h1 aria-label="India on foot."><span>India</span> <span>on foot<span className="stop">.</span></span></h1>
            <div className="shop-actions">
              <Link className="shop-action" data-return="shop-chapter" to={url}>{cta} <Icon name="arrow" /></Link>
              <Link className="all-mobile" to="/shop">Shop all</Link>
            </div>
          </div>
        </div>
        {featured && (
          <Link className="featured-link" data-return="featured" to={"/product/" + featured.id}>
            <span>{featured.name}</span>
            <span>{money(unitPrice(featured))} <Icon name="arrow" /></span>
          </Link>
        )}
      </section>
      <PairShelf key={active.slug} chapter={active} products={products} />
    </div>
  );
}
