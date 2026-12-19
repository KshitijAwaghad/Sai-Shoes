import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { available } from "../store/catalogue";
import Price from "./Price";
import ProductImage from "./ProductImage";

export default function ProductCard({ product }) {
  const { toggleWishlist, isWishlisted } = useCart();
  const liked = isWishlisted(product.id);
  const href = "/product/" + product.id;
  const variant = product.variants.find(available) ?? product.variants[0];

  return (
    <article className="product-card">
      <button className={liked ? "wish-btn active" : "wish-btn"} onClick={() => toggleWishlist(product.id)}
        aria-label={"Save " + product.name} aria-pressed={liked}>
        {liked ? "♥" : "♡"}
      </button>
      <Link to={href} className="product-image-wrap" aria-label={product.name}>
        <ProductImage product={product} src={variant.images[0]} className="product-image" />
      </Link>
      <div className="product-info">
        <p className="tiny muted">{product.brand}</p>
        <Link to={href} className="product-name">{product.name}</Link>
        <Price product={product} />
        {available(variant) ? <Link className="btn btn-dark" to={href}>Choose size</Link> : <strong>Sold out</strong>}
      </div>
    </article>
  );
}
