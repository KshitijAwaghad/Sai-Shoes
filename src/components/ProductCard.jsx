import { Link } from "react-router-dom";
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
  const { toggleWishlist, isWishlisted } = useCart();
  const { profile, dispatch } = useStore();
  const liked = isWishlisted(product.id);
  const compared = profile.compare.includes(product.id);
  const variants = matchingVariants(product, filters);
  const variant = variants.find(available) ?? variants[0];
  const href = "/product/" + product.id;
  const stock = available(variant);
  const sold = !stock && product.variants.some(available) ? "Size sold out" : "Sold out";

  return (
    <article className="product-card">
      <button className={liked ? "wish-btn active" : "wish-btn"} onClick={() => toggleWishlist(product.id)}
        aria-label={"Save " + product.name} aria-pressed={liked}>
        <Icon name="heart" filled={liked} />
      </button>
      <Link to={href} className="product-image-wrap" aria-label={product.name} data-return={href + "/image"}>
        <PairPhoto product={product} variant={variant} />
      </Link>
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
