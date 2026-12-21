import { useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { QuickPicker } from "./VariantPicker";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import { available } from "../store/catalogue";
import { matchingVariants } from "../store/discovery";
import Price from "./Price";
import ProductImage from "./ProductImage";
import { Icon } from "./Brand";
import PhotoPlaceholder from "./PhotoPlaceholder";

export function PairPhoto({ product, variant }) {
  return variant?.images.length
    ? <ProductImage product={product} src={variant.images[0]} className="product-image" />
    : <PhotoPlaceholder product={product} />;
}

export default function ProductCard({ product, shelf = false, filters = {} }) {
  const [quick, setQuick] = useState(false);
  const navigate = useNavigate();
  const { toggleWishlist, isWishlisted } = useCart();
  const { profile, dispatch } = useStore();
  const liked = isWishlisted(product.id);
  const compared = profile.compare.includes(product.id);
  const variants = matchingVariants(product, filters);
  const variant = variants.find(available) ?? variants[0];
  const href = "/product/" + product.id;
  const stock = available(variant);
  const sold = !stock && product.variants.some(available) ? "Size sold out" : "Sold out";

  function openPhoto(event) {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches ||
      event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const source = event.currentTarget.querySelector("img.product-image");
    const first = product.variants.find((v) => v.active && v.color === product.colors[0]);
    if (!source?.naturalWidth || source.getAttribute("src") !== first?.images[0]) return;
    event.preventDefault();
    source.style.viewTransitionName = "chosen-pair";
    let target;
    const transition = document.startViewTransition(() => {
      flushSync(() => navigate(href));
      target = document.querySelector(".open-photo img");
      if (target?.src === source.src) target.style.viewTransitionName = "chosen-pair";
      else transition.skipTransition();
    });
    transition.finished.finally(() => {
      source.style.viewTransitionName = "";
      if (target) target.style.viewTransitionName = "";
    });
  }

  return (
    <article className="product-card">
      <button className={liked ? "wish-btn active" : "wish-btn"} onClick={() => toggleWishlist(product.id)}
        aria-label={"Save " + product.name} aria-pressed={liked}>
        <Icon name="heart" filled={liked} />
      </button>
      <div className="card-photo">
        <Link to={href} className="product-image-wrap" aria-label={product.name} data-return={href + "/image"} onClick={openPhoto}>
          <PairPhoto product={product} variant={variant} />
        </Link>
        {stock > 0 && <button className="quick-add" aria-label={"Quick add " + product.name} aria-haspopup="dialog"
          onClick={() => setQuick(true)}>+</button>}
      </div>
      {quick && <QuickPicker product={product} initialColor={variant.color} onClose={() => setQuick(false)} />}
      <div className="product-info">
        <p className="tiny muted">{shelf && !variant?.images.length ? product.category : product.brand}</p>
        <Link to={href} className="product-name" data-return={href + "/name"}>{product.name}</Link>
        <Price product={product} />
        {filters.finder && stock > 0 && <span className="match-reason">
          {filters.activity || product.category} · {variant.color} in size {variant.size} is available
        </span>}
        {shelf ? (
          stock ? <Link className="btn btn-dark" to={href} data-return={href + "/size"}>Choose size</Link> : <strong>Sold out</strong>
        ) : (
          <div className="pair-actions">
            <Link to={href} data-return={href + "/size"}>{stock ? "Choose size" : sold} <Icon name="arrow" /></Link>
            <label><input type="checkbox" aria-label={"Compare " + product.name} checked={compared}
              onChange={() => dispatch({ type: "compare", id: product.id })} /> Compare</label>
          </div>
        )}
      </div>
    </article>
  );
}
