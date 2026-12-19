import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import ProductImage from "../components/ProductImage";
import { available } from "../store/catalogue";
import { money } from "../store/pricing";

export default function Cart() {
  const { cartItems, summary, updateQuantity, removeFromCart } = useCart();
  const needsReview = cartItems.some((item) => item.issue);

  return (
    <section className="section container cart-layout">
      <div>
        <h1>{cartItems.length ? "Shopping Cart" : "Your cart is empty."}</h1>
        <div className="cart-list">
          {cartItems.map(({ key, product, variant, issue, name, size, color, unit, quantity }) => (
            <article key={key} className="cart-item">
              <ProductImage product={product} src={variant?.images[0]} />
              <div>
                <h2 className="cart-name">{product?.name ?? name}</h2>
                <p className="muted tiny">{[size && "Size " + size, color].filter(Boolean).join(" · ")}</p>
                {issue ? (
                  <div className="repair">
                    <p>{issue} · Qty {quantity}</p>
                    {product && <Link className="text-link" to={"/product/" + product.id + "?repair=" + key}>Review pair</Link>}
                  </div>
                ) : (
                  <>
                    <span className="price">{money(unit)}</span>
                    <div className="qty-row">
                      <button aria-label={"Decrease " + name} disabled={quantity <= 1}
                        onClick={() => updateQuantity(key, -1)}>−</button>
                      <span>{quantity}</span>
                      <button aria-label={"Increase " + name} disabled={quantity >= available(variant)}
                        onClick={() => updateQuantity(key, 1)}>+</button>
                    </div>
                  </>
                )}
                <button className="text-btn" onClick={() => removeFromCart(key)}>Remove</button>
              </div>
            </article>
          ))}
        </div>
        <Link to="/shop" className="text-link cart-link">Continue shopping</Link>
      </div>
      {cartItems.length > 0 && <aside className="summary-card" aria-live="polite">
        <h2>Price summary</h2>
        {needsReview && <p role="status">Items needing review are excluded from this estimate.</p>}
        <div className="summary-row"><span>Subtotal</span><span>{money(summary.subtotal)}</span></div>
        <div className="summary-row"><span>Standard delivery</span>
          <span>{summary.delivery ? money(summary.delivery) : "Free"}</span></div>
        <div className="summary-row total"><span>Total</span><span>{money(summary.total)}</span></div>
        <p className="tiny muted">Demo cart only. No money moves. Nothing ships.</p>
      </aside>}
    </section>
  );
}
