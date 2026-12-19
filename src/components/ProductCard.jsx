import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { available } from "../store/catalogue";
import Price from "./Price";
import ProductImage from "./ProductImage";
import { Icon } from "./Brand";
import PhotoPlaceholder from "./PhotoPlaceholder";

export default function ProductCard({ product, shelf = false }) {
  const { toggleWishlist, isWishlisted } = useCart();
  const liked = isWishlisted(product.id);
  const href = "/product/" + product.id;
  const variant = product.variants.find(available) ?? product.variants[0];

  return (
    <article className="product-card">
      <button className={liked ? "wish-btn active" : "wish-btn"} onClick={() => toggleWishlist(product.id)}
        aria-label={"Save " + product.name} aria-pressed={liked}>
        <Icon name="heart" filled={liked} />
      </button>
      <Link to={href} className="product-image-wrap" aria-label={product.name}>
        {shelf && !variant.images.length ? <PhotoPlaceholder product={product} /> :
          <ProductImage product={product} src={variant.images[0]} className="product-image" />}
      </Link>
      <div className="product-info">
        <p className="tiny muted">{shelf && !variant.images.length ? product.category : product.brand}</p>
        <Link to={href} className="product-name">{product.name}</Link>
        <Price product={product} />
        {available(variant) ? <Link className="btn btn-dark" to={href}>Choose size</Link> : <strong>Sold out</strong>}
      </div>
    </article>
  );
}
