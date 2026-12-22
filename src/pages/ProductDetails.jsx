import { useEffect, useLayoutEffect, useRef } from "react";
import { useStore } from "../context/StoreContext";
import { Restock } from "../components/Restock";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import Gallery from "../components/Gallery";
import Delivery from "../components/Delivery";
import { Icon } from "../components/Brand";
import { VariantPicker, useSelection } from "../components/VariantPicker";
import Price from "../components/Price";
import { isSamplePhoto } from "../store/catalogue";

export default function ProductDetails({ products }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const key = params.get("repair");
  const product = products.find((item) => item.id === id || item.id === Number(id));
  const { cartItems } = useCart();
  const line = cartItems.find((entry) => entry.key === key && entry.id === product?.id);
  if (!product || (key !== null && !line)) {
    return (
      <section className="section container">
        <p className="empty-text">{product ? "Cart item no longer available." : "Product not found."}</p>
        <Link to={key === null ? "/shop" : "/cart"} className="btn btn-dark">
          {key === null ? "Back to Shop" : "Back to cart"}
        </Link>
      </section>
    );
  }
  return <Details key={id + "/" + key} product={product} line={line} />;
}

function Details({ product, line }) {
  const { persona, dispatch } = useStore();
  const recorded = useRef(null);
  useEffect(() => {
    if (recorded.current === persona.id) return;
    recorded.current = persona.id;
    dispatch({ type: "view", id: product.id });
  }, [persona.id, product.id, dispatch]);
  const { toggleWishlist, isWishlisted } = useCart();
  const selection = useSelection(product, line);
  const liked = isWishlisted(product.id);
  const title = useRef(null);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    title.current.focus({ preventScroll: true });
  }, []);

  return (
    <section className="product-view">
      <Gallery product={product} variant={selection.preview}
        key={selection.color + "/" + selection.preview?.images.join("/")}>
        <button className="wish-btn" aria-label="Save pair" aria-pressed={liked}
          onClick={() => toggleWishlist(product.id)}><Icon name="heart" filled={liked} /></button>
      </Gallery>
      <div className="details-content">
        <p className="pair-kicker">{product.brand} / {product.category}</p>
        <div className="pair-title">
          <h1 ref={title} tabIndex={-1}>{product.name}</h1>
          <Price product={product} />
        </div>
        {isSamplePhoto(product, selection.preview?.images[0]) && <p className="tiny muted">Illustrative demo photography</p>}
        {line && <p role="status">Review this cart item. Choose a size and confirm the current price.</p>}
        <VariantPicker product={product} selection={selection} line={line}>
          <Delivery />
        </VariantPicker>
        <Link className="text-link cart-link" to="/cart">View bag</Link>
        <Restock product={product} color={selection.color} />
        {product.rating != null && <details className="sample-reviews">
          <summary>Sample reviews · {product.rating} / 5</summary>
          <p>Aarav S. · 5/5 · Fit and finish feel premium. Excellent comfort.</p>
          <p>Meera P. · 4/5 · Clean look, very versatile with daily outfits.</p>
          <p>Rohan K. · 5/5 · Great cushioning and quality stitching.</p>
        </details>}
      </div>
    </section>
  );
}
