import { useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import ProductImage from "../components/ProductImage";
import Totals from "../components/Totals";
import OrderRoute from "../components/OrderRoute";
import { AftercareUnit, Support } from "../components/OrderAftercare";
import ShopDialog from "../components/ShopDialog";
import { available } from "../store/catalogue";
import { money, unitPrice } from "../store/pricing";
import { payments } from "../store/checkout";
import { canCancel, clock, day, eligible, journey, statuses } from "../store/orders";

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const formatDate = (timestamp) => date.format(timestamp);

function Heading({ children }) {
  const ref = useRef(null);
  useLayoutEffect(() => { ref.current.focus({ preventScroll: true }); }, []);
  return <h1 tabIndex={-1} ref={ref}>{children}</h1>;
}

function Item({ item, children }) {
  return <article className="order-item">
    <ProductImage product={item} src={item.image} />
    <div>
      <h3>{item.name}</h3>
      <p>{item.sizeSystem || "Size"} {item.size} × {item.quantity} · {item.color}</p>
      {children}
    </div>
    <strong>{money(item.unit * item.quantity)}</strong>
  </article>;
}

export function Orders() {
  const { profile, persona, dispatch } = useStore();
  const notices = profile.notifications ?? [];
  const unread = notices.filter((notice) => !notice.read).length;
  return <section className="orders-page">
    <div className="orders-inner">
      <Heading>My orders</Heading>
      <p>{persona.name} · Demo store</p>
      {!profile.orders.length && <p className="orders-empty">No demo orders yet. <Link className="checkout-link" to="/shop">Shop all</Link></p>}
      <div className="orders-list">
        {[...profile.orders].reverse().map((order) => {
          const item = order.receipt.items[0];
          return <Link className="orders-card" key={order.id} to={"/orders/" + order.id}>
            <ProductImage product={item} src={item.image} />
            <div>
              <span className="order-number">#{order.id}</span>
              <h2>{item.name}{order.receipt.items.length > 1 && " + " + (order.receipt.items.length - 1) + " more"}</h2>
              <p>{statuses[order.fulfilment.status]} · {formatDate(order.receipt.placedAt)}</p>
            </div>
            <span aria-hidden="true">↗</span>
          </Link>;
        })}
      </div>
      {notices.length > 0 && <section className="order-section">
        <div className="orders-bar">
          <h2>Notifications{unread ? " · " + unread + " unread" : ""}</h2>
          {unread > 0 && <button className="text-btn checkout-link" onClick={() => dispatch({ type: "readOrderNotifications" })}>
            Mark all read
          </button>}
        </div>
        <ul className="order-events">
          {[...notices].reverse().map((notice) => <li key={notice.id} className={notice.read ? "" : "unread"}>
            <Link to={"/orders/" + notice.orderId}>{notice.label} · #{notice.orderId}</Link>
            <time>{formatDate(notice.at)}</time>
          </li>)}
        </ul>
      </section>}
    </div>
  </section>;
}

function Timeline({ order, run }) {
  const [open, setOpen] = useState(false);
  const title = useRef(null);
  const { status } = order.fulfilment;
  const stage = journey.indexOf(status);
  return <section className="order-tracking">
    <h2 ref={title} tabIndex={-1}>{statuses[status]}</h2>
    {stage >= 0 && <>
      <p>{status === "delivered" ? "Delivered in the demo to " : "Sample destination · "}{order.receipt.destination.city}</p>
      <OrderRoute stage={stage} city={order.receipt.destination.city} />
      <ol className="order-timeline">
        {journey.map((step, index) => <li key={step}
          className={index < stage ? "complete" : index === stage ? "current" : ""}
          aria-current={index === stage ? "step" : undefined}>
          <span aria-hidden="true">{index < stage ? "✓" : ""}</span>{statuses[step]}
        </li>)}
      </ol>
    </>}
    {stage >= 0 && stage < journey.length - 1 && <button className="bag-action" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      Simulate delivery <span aria-hidden="true">→</span>
    </button>}
    {open && <ShopDialog title="Simulate delivery" onClose={() => setOpen(false)}>
      {journey.slice(stage + 1).map((target) => <button className="checkout-option" key={target} onClick={async () => {
        if (await run({ type: "advanceDelivery", expected: status, target })) {
          setOpen(false);
          requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
        }
      }}>{statuses[target]}</button>)}
    </ShopDialog>}
  </section>;
}

function Receipt({ order, products, run }) {
  const { receipt } = order;
  const method = payments.find((payment) => payment.id === receipt.payment).label;
  const refund = (order.cancellationRefund ?? 0) + order.returns.reduce((sum, entry) => sum + (entry.refund ?? 0), 0);
  const paymentLabel = { due: "Due on simulated delivery", paid: "Simulated payment recorded", void: "Voided · ₹0 refund", refunded: "Refunded" };
  return <section className="order-section order-receipt">
    <div className="orders-bar">
      <h2>Demo receipt</h2>
      <button className="text-btn checkout-link" onClick={() => window.print()}>Print receipt</button>
    </div>
    <p>DEMO · No transaction · Not a tax invoice</p>
    <p>#{receipt.id} · {formatDate(receipt.placedAt)}</p>
    {receipt.items.map((item) => {
      const product = products.find((p) => p.id === item.id);
      const variant = product?.variants.find((v) => v.sku === item.sku);
      const price = product && unitPrice(product);
      return <Item key={item.key} item={item}>
        <button className="text-btn checkout-link" onClick={() => run({ type: "buyAgain", key: item.key, unit: price }, "Pair added to bag")}
          disabled={!available(variant)}>Buy again{available(variant) > 0 && " · " + money(price)}</button>
      </Item>;
    })}
    <p>{receipt.destination.city} · {receipt.destination.pin}</p>
    <Totals estimate={{ ...receipt, deliverable: true }} />
    <p>{method} · {paymentLabel[order.payment.status]}</p>
    {refund > 0 && <p>Demo refunds completed · {money(refund)}</p>}
  </section>;
}

function Detail({ order }) {
  const { products, dispatch, demoTime } = useStore();
  const [cancel, setCancel] = useState(false);
  const time = clock({ demoTime }, Date.now());
  const delivered = order.fulfilment.status === "delivered";
  const canRequest = eligible(order, time);
  const run = (action, message) => dispatch({ orderId: order.id, ...action }, message);
  const events = [
    { id: "placed", label: "Order placed", at: order.receipt.placedAt },
    ...(order.history ?? []),
  ];
  return <section className="orders-page order-detail">
    <div className="orders-inner">
      <Heading>Track order</Heading>
      <p className="order-number">Demo order #{order.id}</p>
      <div className="order-layout">
        <div>
          <div className="tracking-items">
            {order.receipt.items.map((item) => <Item key={item.key} item={item} />)}
          </div>
          <Timeline order={order} run={run} />
          {canCancel(order) && <button className="text-btn checkout-link" onClick={() => setCancel(true)}>Cancel order</button>}
        </div>
        <div>
          <Receipt order={order} products={products} run={run} />
          {delivered && <section className="order-section">
            <h2>Returns, exchanges and fit</h2>
            <div className="orders-bar">
              <div>
                <p>Demo date · {formatDate(time)}</p>
                <p>{canRequest ? "Request by " + formatDate(order.fulfilment.deliveredAt + 7 * day) : "The seven-day request window has closed."}</p>
              </div>
              <button className="text-btn checkout-link" onClick={() => run({ type: "advanceDemoDay" })}>Advance 1 day</button>
            </div>
            <ul className="aftercare-list">
              {order.receipt.units.map((unit, index) => {
                const line = order.receipt.items.find((item) => item.key === unit.key);
                return <AftercareUnit key={index} {...{ line, unit, index, order, products, canRequest, run }} />;
              })}
            </ul>
          </section>}
          <details className="order-section" open>
            <summary>Event history</summary>
            <ul className="order-events">
              {[...events].reverse().map((entry) => <li key={entry.id}><span>{entry.label}</span><time>{formatDate(entry.at)}</time></li>)}
            </ul>
          </details>
          <Support order={order} run={run} />
        </div>
      </div>
      {cancel && <ShopDialog title="Cancel demo order?" onClose={() => setCancel(false)}>
        <p>{order.payment.status === "due" ? "The unpaid demo total will be voided." :
          "The full demo total, including delivery, will be refunded."} Available pairs will return to stock.</p>
        <button className="bag-action" onClick={async () => {
          if (await run({ type: "cancelOrder" })) setCancel(false);
        }}>Confirm cancellation</button>
      </ShopDialog>}
    </div>
  </section>;
}

export function OrderDetails() {
  const { id } = useParams();
  const { profile } = useStore();
  const order = profile.orders.find((entry) => entry.id === id);
  if (!order) return <section className="orders-page"><div className="orders-inner">
    <Heading>Order unavailable</Heading>
    <p>Choose an order from your current demo profile.</p>
    <Link className="checkout-link" to="/orders">My orders</Link>
  </div></section>;
  return <Detail key={order.id} order={order} />;
}
