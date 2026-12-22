import { useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import Totals from "../components/Totals";
import { pendingAttempt } from "../store/checkout";
import Delivery from "../components/Delivery";
import ShopDialog from "../components/ShopDialog";
import ProductImage from "../components/ProductImage";
import { QuickPicker } from "../components/VariantPicker";
import { available } from "../store/catalogue";
import { estimate, resolveLine } from "../store/bag";
import { money, promotion } from "../store/pricing";

function describe(item) {
  return [item.color, item.size && (item.product?.sizeSystem || "Size") + " " + item.size].filter(Boolean).join(" · ");
}

function Pair({ item, direct, saved, onRemove }) {
  const { updateQuantity } = useCart();
  const { dispatch } = useStore();
  const [edit, setEdit] = useState(false);
  const { key, product, variant, issue, unit, quantity } = item;
  const name = product?.name ?? item.name;
  return (
    <article className="bag-item">
      <ProductImage product={product} src={variant?.images[0]} />
      <div>
        <div className="pair-title">
          <h3>{product ? <Link to={"/product/" + product.id}>{name}</Link> : name}</h3>
          {!issue && <strong>{money(unit * quantity)}</strong>}
        </div>
        <p>{describe(item)}</p>
        {issue && <p className="repair">{issue}</p>}
        {issue || direct || saved ? <p>Qty {quantity}</p> :
          <div className="qty-row">
            <button aria-label={"Decrease " + name} disabled={quantity <= 1}
              onClick={() => updateQuantity(key, -1)}>−</button>
            <span>{quantity}</span>
            <button aria-label={"Increase " + name} disabled={quantity >= available(variant)}
              onClick={() => updateQuantity(key, 1)}>+</button>
            {quantity > 1 && <small>{money(unit)} each</small>}
          </div>}
        <div className="line-actions">
          {saved ? <>
            {!issue && <button onClick={() => dispatch({ type: "restoreLater", key }, "Moved to bag")}>Move to bag</button>}
            <button onClick={() => dispatch({ type: "forgetLater", key }, "Saved pair removed")}>Remove</button>
          </> : <>
            {issue && product && !direct ?
              <Link to={"/product/" + product.id + "?repair=" + key}>Review pair</Link> :
              product && <button onClick={() => setEdit(true)} aria-haspopup="dialog">Edit pair</button>}
            {direct && !product && <Link to="/shop">Choose another pair</Link>}
            {!direct && !issue && <button onClick={() => dispatch({ type: "saveLater", key }, "Saved for later")}>Save for later</button>}
            {!direct && <button onClick={() => onRemove(item)}>Remove</button>}
          </>}
        </div>
        {edit && product && <QuickPicker product={product} line={item} direct={direct} onClose={() => setEdit(false)} />}
      </div>
    </article>
  );
}

function Coupon({ direct, summary, code }) {
  const { dispatch, offers } = useStore();
  const example = offers.find((offer) => offer.code === "STEP10" && !offer.expired);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  function apply(event) {
    event.preventDefault();
    const check = promotion(summary.subtotal, input, offers);
    if (check.error) return setError(check.error);
    dispatch({ type: "delivery", direct, code: input }, "Coupon applied");
  }
  return (
    <div className="coupon">
      {code ? <div className="summary-row">
        <strong>{code}{!summary.error && " applied"}</strong>
        <button className="text-btn text-link" onClick={() => dispatch({ type: "delivery", direct, code: "" })}>Remove coupon</button>
      </div> :
        <form onSubmit={apply}>
          <input aria-label="Coupon code" placeholder="Coupon code" autoComplete="off" maxLength={24} value={input}
            onChange={(e) => { setInput(e.target.value); setError(""); }} />
          <button disabled={!input.trim()}>Apply</button>
        </form>}
      {!code && example && <small>Try {example.code} · {example.percent}% off from {money(example.minimum)}, up to {money(example.cap)}.</small>}
      {(error || summary.error) && <p role="alert">{error || summary.error}</p>}
    </div>
  );
}

function Bag({ direct }) {
  const { products, profile, offers, dispatch } = useStore();
  const { removeFromCart } = useCart();
  const [removedKey, setRemovedKey] = useState(null);
  const [review, setReview] = useState(false);
  const heading = useRef(null);
  useLayoutEffect(() => { heading.current.focus({ preventScroll: true }); }, []);
  const order = estimate(products, profile, offers, direct);
  const { items, summary, options, destination, canReview } = order;
  const pending = pendingAttempt(profile, direct);
  const checkoutPath = direct ? "/checkout?mode=now" : "/checkout";
  const later = direct ? [] : profile.later ?? [];
  const removed = profile.removed?.key === removedKey && resolveLine(products, profile.removed);
  async function remove(item) {
    if (await removeFromCart(item.key)) setRemovedKey(item.key);
  }

  return (
    <section className="bag-page">
      <div className="bag-inner">
        <div className="bag-lines">
          <h1 tabIndex={-1} ref={heading}>{direct ? "Buy now" : "Your bag"}</h1>
          {direct && <p>This selection is separate from your bag.</p>}
          {!direct && pendingAttempt(profile, true) && <p className="repair">
            <Link className="text-link" to="/checkout?mode=now">Resume pending Buy now payment</Link>
          </p>}
          {removed && !removed.issue && <div className="undo" role="status">
            <span>{removed.name} removed</span>
            <button className="text-btn text-link" onClick={() => dispatch({ type: "undo", key: removed.key })}>Undo</button>
          </div>}
          {pending && <p className="repair">A demo payment is pending.{" "}
            <Link className="text-link" to={checkoutPath}>Resume checkout</Link>
          </p>}
          {!items.length && <p>{direct ? "Choose a pair to buy now." : "Your bag is empty."}</p>}
          {items.map((item) => <Pair key={item.key} item={item} direct={direct} onRemove={remove} />)}
          <Link to={direct ? "/cart" : "/shop"} className="text-link cart-link">
            {direct ? "Back to bag" : "Continue shopping"}
          </Link>
        </div>
        {items.length > 0 && <aside className="summary-card">
          <h2>Price summary</h2>
          {items.some((item) => item.issue) && <p className="repair" role="status">Items needing review are excluded from this estimate.</p>}
          <Delivery direct={direct} methods />
          <Coupon key={options.code + "/" + summary.subtotal} direct={direct} summary={summary} code={options.code} />
          <Totals estimate={order} />
          <button className="text-btn text-link review-link" disabled={!canReview} aria-haspopup="dialog" onClick={() => setReview(true)}>
            Review selection
          </button>
          {canReview || pending ?
            <Link className="bag-action" to={checkoutPath}>{pending ? "Resume payment" : "Checkout"} <span aria-hidden="true">→</span></Link>
            : <button className="bag-action" disabled>Checkout</button>}
          <p className="tiny muted">Demo only. No money moves. Nothing ships.</p>
        </aside>}
        {later.length > 0 && <section className="later">
          <h2>Saved for later</h2>
          {later.map((line) => <Pair key={line.key} item={resolveLine(products, line)} saved />)}
        </section>}
      </div>
      {review && <ShopDialog title="Demo review" onClose={() => setReview(false)}>
        {canReview ? <>
          {items.map((item) => <div className="mini-pair" key={item.key}>
            <ProductImage product={item.product} src={item.variant.images[0]} />
            <div><h3>{item.product.name}</h3><p>{describe(item)} · Qty {item.quantity}</p></div>
          </div>)}
          <p>{destination.city} · {destination.pin} · {options.method === "standard" ? "3–5" : "1–2"} simulated days</p>
          <Totals estimate={order} />
        </> : <p role="alert">Your selection changed. Check availability and delivery again.</p>}
        <p>No order is placed. No money moves. Nothing ships.</p>
        <button className="bag-action" onClick={() => setReview(false)}>Done</button>
      </ShopDialog>}
    </section>
  );
}

export default function Cart() {
  const [params] = useSearchParams();
  const { persona } = useStore();
  const direct = params.get("mode") === "now";
  return <Bag key={persona.id + "/" + direct} direct={direct} />;
}
