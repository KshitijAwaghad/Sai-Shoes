import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Brand";
import ProductCard from "../components/ProductCard";
import { resolveChapters } from "../data/chapters";
import { available } from "../store/catalogue";
import { money, unitPrice } from "../store/pricing";

const number = (value) => String(value).padStart(2, "0");

function Scene({ chapter }) {
  const [failed, setFailed] = useState(false);
  const { image, alt, wideFocus, portraitFocus } = chapter;
  if (failed) return <p className="missing-scene" role="status">Scene unavailable</p>;
  return (
    <picture className="scene" style={{ "--wide-focus": wideFocus, "--portrait-focus": portraitFocus }}>
      <source media="(max-width: 699px)" type="image/avif" srcSet={image + "-portrait.avif"} width="900" height="1200" />
      <source media="(max-width: 699px)" type="image/webp" srcSet={image + "-portrait.webp"} width="900" height="1200" />
      <source type="image/avif" srcSet={image + "-wide.avif"} />
      <img src={image + "-wide.webp"} width="1774" height="887" alt={alt} fetchpriority="high"
        onError={() => setFailed(true)} />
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
  const [selection, setSelection] = useState("chennai");
  const chapters = resolveChapters(products);
  const active = chapters.find((chapter) => chapter.slug === selection) ?? chapters[0];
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
  return (
    <div className="campaign">
      <section className="opening" aria-label="One day across India">
        <div className="billboard">
          <Scene key={active.slug} chapter={active} />
          <div className="campaign-copy">
            <p className="dateline" aria-live="polite" aria-atomic="true">
              <span>{number(chapters.indexOf(active) + 1)} / {number(chapters.length)}</span>
              <span>{city} · <time>{time}</time></span>
            </p>
            <h1 aria-label="India on foot."><span>India</span> <span>on foot<span className="stop">.</span></span></h1>
            <div className="shop-actions">
              <Link className="shop-action" to={url}>{cta} <Icon name="arrow" /></Link>
              <Link className="all-mobile" to="/shop">Shop all</Link>
            </div>
          </div>
        </div>
        <div className="city-strip" role="group" aria-label="Choose a city"
          style={{ "--count": chapters.length }}>
          {chapters.map((chapter) => (
            <button key={chapter.slug} aria-pressed={chapter === active}
              onClick={() => setSelection(chapter.slug)}>
              <img src={chapter.image + "-thumb.webp"} alt="" width="360" height="200"
                onError={(event) => { event.currentTarget.hidden = true; }} />
              <span><time>{chapter.time}</time><strong>{chapter.city}</strong></span>
            </button>
          ))}
        </div>
        {featured && (
          <Link className="featured-link" to={"/product/" + featured.id}>
            <span>{featured.name}</span>
            <span>{money(unitPrice(featured))} <Icon name="arrow" /></span>
          </Link>
        )}
      </section>
      <PairShelf key={active.slug} chapter={active} products={products} />
    </div>
  );
}
