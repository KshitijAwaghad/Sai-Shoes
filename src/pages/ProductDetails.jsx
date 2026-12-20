import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { Restock } from "../components/Restock";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { available, findVariant } from "../store/catalogue";
import ProductImage from "../components/ProductImage";
import Price from "../components/Price";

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
  const { addToCart, toggleWishlist, isWishlisted } = useCart();
  const navigate = useNavigate();
  const [size, setSize] = useState(null);
  const [color, setColor] = useState(() => {
    if (line && product.colors.length > 1) return product.colors.includes(line.color) ? line.color : null;
    return product.colors[0];
  });
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const [busy, setBusy] = useState(false);
  const variant = findVariant(product, size, color);
  const remaining = available(variant);
  const liked = isWishlisted(product.id);
  const ready = remaining > 0 && Number.isInteger(quantity) && quantity > 0 && quantity <= remaining;

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  async function submit() {
    if (busy || !ready) return;
    setBusy(true);
    const ok = await addToCart(product, { size, color, quantity, key: line?.key });
    setBusy(false);
    if (ok && line) navigate("/cart", { replace: true });
  }

  return (
    <section className="section container details-layout">
      <div className="details-main-image">
        <ProductImage eager product={product} src={(variant ?? product.variants.find((v) => v.color === color))?.images[0]} />
      </div>
      <div className="details-content">
        <p className="tiny muted">{product.brand} / {product.category}</p>
        <h1>{product.name}</h1>
        <Price product={product} />
        {product.rating != null && <p className="muted">Sample rating · {product.rating} / 5</p>}
        {line && <p role="status">Review this cart item. Choose a size and confirm the current price.</p>}
        <fieldset className="selector-group">
          <legend>Colour</legend>
          <div className="chip-row">
            {product.colors.map((item) => (
              <button key={item} onClick={() => { setColor(item); setSize(null); }}
                className={color === item ? "active" : ""} aria-pressed={color === item}>{item}</button>
            ))}
          </div>
        </fieldset>
        <fieldset className="selector-group">
          <legend>Select size{product.sizeSystem && " (" + product.sizeSystem + ")"}</legend>
          <div className="chip-row">
            {product.sizes.map((item) => {
              const soldOut = color && !available(findVariant(product, item, color));
              return (
                <button key={item} onClick={() => setSize(item)} className={size === item ? "active" : ""}
                  aria-pressed={size === item} disabled={!color || soldOut}>
                  {item}{soldOut && " · Sold out"}
                </button>
              );
            })}
          </div>
        </fieldset>
        <p className="tiny muted" aria-live="polite">
          {!color ? "Choose a colour first." : size === null ? "Choose a size to add this pair." :
            remaining + " available in " + color + " · Size " + size}
        </p>
        {line && <label>Quantity <input type="number" min="1" max={remaining || 1} value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))} /></label>}
        <div className="details-actions">
          <button className="btn btn-dark" disabled={!ready || busy} onClick={submit}>
            {line ? "Update cart" : "Add to Cart"}
          </button>
          <button className="btn btn-light" aria-pressed={liked} onClick={() => toggleWishlist(product.id)}>
            {liked ? "Saved" : "Save pair"}
          </button>
        </div>
        <Restock product={product} color={color} />
        <Link className="text-link cart-link" to="/cart">View cart</Link>
      </div>
      {product.rating != null && <details className="sample-reviews">
        <summary>Sample reviews</summary>
        <p>Aarav S. · 5/5 · Fit and finish feel premium. Excellent comfort.</p>
        <p>Meera P. · 4/5 · Clean look, very versatile with daily outfits.</p>
        <p>Rohan K. · 5/5 · Great cushioning and quality stitching.</p>
      </details>}
    </section>
  );
}
