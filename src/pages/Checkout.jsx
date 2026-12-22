import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { changeBag } from "../store/bag";
import { checkoutReview, payments, pendingAttempt, reviewChanges } from "../store/checkout";
import { money } from "../store/pricing";
import { DeliveryChoice, PaymentChoice, ShopperChoice } from "../components/CheckoutChoices";
import { Icon } from "../components/Brand";
import ProductImage from "../components/ProductImage";
import Totals from "../components/Totals";

function Pairs({ items }) {
  return <div className="checkout-pairs">
    {items.map((item) => (
      <article key={item.key}>
        <ProductImage product={item} src={item.image} eager />
        <div>
          <h2>{item.name}</h2>
          <p>{item.size && (item.sizeSystem || "Size") + " " + item.size}  × {item.quantity}</p>
          <p className="checkout-note">{item.color}</p>
          {item.issue && <p className="repair">{item.issue}</p>}
        </div>
        {!item.issue && <strong>{money(item.unit * item.quantity)}</strong>}
      </article>
    ))}
  </div>;
}

function Summary({ review }) {
  const { options, destination } = review;
  return <>
    <Pairs items={review.items} />
    <p className="checkout-destination">{destination.city} · {options.pin} · {options.method === "standard" ?
      "3–5" : "1–2"} simulated days</p>
    <Totals estimate={review} />
  </>;
}

function Changes({ messages }) {
  if (!messages.length) return null;
  return <div className="checkout-changes" role="alert">
    <strong>Review the changes</strong>
    <ul>{messages.map((message, i) => <li key={i}>{message}</li>)}</ul>
  </div>;
}

function Result({ attempt, live, busy, submit, restart, back }) {
  const { profile } = useStore();
  const method = payments.find((entry) => entry.id === attempt.payment).label;
  if (attempt.status === "success") {
    const { receipt, payment } = profile.orders.find((order) => order.id === attempt.orderId);
    return <>
      <p className="order-number">Demo order #{receipt.id}</p>
      <Summary review={{ ...receipt, deliverable: true }} />
      <p className="checkout-destination">{method} · {payment.status === "due" ?
        "Due on simulated delivery" : payment.status === "paid" ? "Simulated payment complete" :
          payment.status === "void" ? "Voided" : "Refunded"}</p>
      <Link className="bag-action" to={"/orders/" + receipt.id}>Track demo order <Icon name="arrow" /></Link>
      <Link className="checkout-link" to="/shop">Continue shopping</Link>
    </>;
  }
  if (attempt.status === "pending") {
    const changes = reviewChanges(attempt.review, live);
    return <>
      <p className="checkout-destination">{method} is pending. This does not reserve stock. Resume any time from your bag.</p>
      <Summary review={attempt.review} />
      <Changes messages={changes} />
      <div className="resolve-controls">
        <button className="bag-action" disabled={busy} onClick={() => submit(changes.length ? "review" : "success")}>
          {changes.length ? "Return to review" : "Resolve success"}</button>
        <button className="buy-action" disabled={busy} onClick={() => submit("failure")}>Resolve failure</button>
        <button className="text-btn checkout-link" disabled={busy} onClick={() => submit("cancel")}>Cancel</button>
      </div>
    </>;
  }
  return <>
    <p className="checkout-destination">No order was placed. Check your selection before trying again.</p>
    <Changes messages={attempt.changes ?? []} />
    <button className="bag-action" onClick={restart}>{attempt.status === "failure" ? "Retry" : "Review selection"}</button>
    <Link className="checkout-link" to={back}>Back to selection</Link>
  </>;
}

const titles = {
  pending: "Payment pending", success: "Order placed", failure: "Demo payment failed",
  cancelled: "Payment cancelled", changed: "Selection changed",
};

function CheckoutScreen({ direct }) {
  const { profile, persona, products, offers, dispatch, switchProfile } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const path = "/checkout" + (direct ? "?mode=now" : "");
  const back = "/cart" + (direct ? "?mode=now" : "");
  const live = checkoutReview(products, profile, offers, direct);
  const [accepted, setAccepted] = useState(live);
  const [payment, setPayment] = useState("upi");
  const [outcome, setOutcome] = useState("success");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const timer = useRef(null);
  const heading = useRef(null);
  const attemptId = location.state?.attemptId;
  const attempt = profile.attempts?.find((entry) => entry.id === attemptId && entry.direct === direct)
    ?? pendingAttempt(profile, direct);
  const changes = reviewChanges(accepted, live);
  const staff = persona.role === "admin";

  // Keep the attempt in this history entry, outside the shareable URL.
  useEffect(() => {
    if (attempt && attempt.id !== attemptId) navigate(path, { replace: true, state: { attemptId: attempt.id } });
  }, [attempt, attemptId, navigate, path]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    heading.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [attempt?.status]);

  function restart() {
    setAccepted(live);
    setPayment(attempt?.payment ?? "upi");
    setOutcome("success");
    setError("");
    navigate(path, { replace: true });
  }

  async function changeDelivery(values) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const action = { type: "delivery", direct, ...values };
    // Accept only the requested change. A concurrent catalogue or bag update still needs review.
    const expected = { ...profile };
    changeBag({ products, coupons: offers }, expected, action);
    if (await dispatch(action)) {
      setAccepted(checkoutReview(products, expected, offers, direct));
      setError("");
    }
    setBusy(false);
    lock.current = false;
  }

  function submit(result) {
    if (lock.current) return;
    if (!attempt && (!live.canReview || changes.length || (payment === "cod" && !live.cod))) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const id = attempt?.id ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
    const action = attempt ? { type: "resolveCheckout", attemptId: id, outcome: result }
      : { type: "checkout", attemptId: id, review: accepted, payment, outcome: result };
    if (!attempt) navigate(path, { replace: true, state: { attemptId: id } });
    // The short simulation runs before opening IndexedDB. Leaving during it cancels the timer.
    timer.current = setTimeout(async () => {
      if (!await dispatch(action)) setError("Could not save this attempt. Check your selection and try again.");
      lock.current = false;
      setBusy(false);
    }, 420);
  }

  const empty = !live.items.length;
  const blocked = staff || empty;
  return (
    <section className={"checkout" + (attempt || blocked ? " checkout-result" : "")}>
      <div className="checkout-inner">
        <header className="checkout-title">
          <div>
            <h1 ref={heading} tabIndex={-1}>{titles[attempt?.status] ?? "Checkout"}</h1>
            {!attempt && <ShopperChoice disabled={busy} onSwitch={(next) => {
              switchProfile(next);
              navigate(path, { replace: true });
            }} />}
          </div>
          <p>Simulation only. No money moves. Nothing ships.</p>
        </header>
        {attempt ? <Result attempt={attempt} live={live} busy={busy} submit={submit} restart={restart} back={back} />
          : blocked ? <>
            <p className="checkout-destination">{staff ? "Choose Guest or a sample shopper to check out." :
              direct ? "Choose a pair with Buy now first." : persona.name + " has an empty bag."}</p>
            <Link className="bag-action" to={staff ? "/login" : "/shop"}>{staff ? "Choose shopper" : "Shop all"}</Link>
            <Link className="checkout-link" to="/cart">Back to bag</Link>
          </> : <div className="checkout-grid">
            <div>
              <Pairs items={live.items} />
              <DeliveryChoice review={live} disabled={busy || changes.length > 0} onChange={changeDelivery} />
              <Link className="checkout-link edit-selection" to={back}>Edit selection</Link>
            </div>
            <div>
              <PaymentChoice payment={payment} setPayment={setPayment} outcome={outcome}
                setOutcome={setOutcome} cod={live.cod} disabled={busy} />
              <Totals estimate={live} />
              <Changes messages={changes} />
              {live.summary.error && <p role="alert">{live.summary.error}. Review your coupon in the bag.</p>}
              {changes.length > 0 && <button className="buy-action" disabled={busy}
                onClick={() => setAccepted(live)}>Review updated selection</button>}
              {!live.canReview && <Link className="checkout-link" to={back}>Check selection and delivery</Link>}
              <button className="bag-action" disabled={busy || !live.canReview || changes.length > 0 ||
                (payment === "cod" && !live.cod)} onClick={() => submit(outcome)}>
                {busy && attemptId ? "Checking selection…" : <>Place demo order <Icon name="arrow" /></>}
              </button>
              <p className="checkout-note checkout-disclosure">No money moves. Nothing ships.</p>
            </div>
          </div>}
        {busy && <p className="checkout-busy" role="status">Checking your selection…</p>}
        {error && <p className="checkout-changes" role="alert">{error}</p>}
      </div>
    </section>
  );
}

export default function Checkout() {
  const [params] = useSearchParams();
  const { persona } = useStore();
  const direct = params.get("mode") === "now";
  return <CheckoutScreen key={persona.id + "/" + direct} direct={direct} />;
}
