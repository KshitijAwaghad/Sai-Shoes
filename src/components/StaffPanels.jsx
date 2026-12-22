import { useState } from "react";
import { Link } from "react-router-dom";
import { chapters } from "../data/chapters";
import { useStore } from "../context/StoreContext";
import { canCancel, journey, statuses } from "../store/orders";
import { money } from "../store/pricing";
import { AftercareUnit } from "./OrderAftercare";

export function StaffOverview({ metrics }) {
  const { placed, delivered, collected, refunds, sizes, lowStock } = metrics;
  return <>
    <dl className="staff-metrics">
      {[["Placed orders", placed], ["Delivered value", money(delivered)],
        ["Demo refunds", money(refunds)], ["Net collected", money(collected)]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="staff-grid">
      <section className="staff-panel">
        <h2>Popular sizes</h2>
        {sizes.length ? <ul className="staff-bars">{sizes.map(([size, count]) => (
          <li key={size}><span>{size}</span><meter min="0" max={sizes[0][1]} value={count} aria-label={size + " ordered"} /><strong>{count}</strong></li>
        ))}</ul> : <p>Size counts appear after the first demo order.</p>}
      </section>
      <section className="staff-panel">
        <h2>Low stock <small>{lowStock.length} sizes</small></h2>
        {lowStock.length ? <ul className="staff-stock">{lowStock.map((item) => <li key={item.sku}>
          <span>{item.name}<small>{item.color} · Size {item.size}</small></span>
          <strong>{item.count ? "Last pair" : "Sold out"}</strong>
        </li>)}</ul> : <p>All active sizes have at least two available units.</p>}
        <a className="checkout-link" href="#catalogue">Manage catalogue</a>
      </section>
    </div>
  </>;
}

function CouponEditor({ offer, dispatch }) {
  const [minimum, setMinimum] = useState(offer.minimum / 100);
  const [cap, setCap] = useState(offer.cap / 100);
  const [percent, setPercent] = useState(offer.percent);
  const [expired, setExpired] = useState(offer.expired);
  const [busy, setBusy] = useState(false);
  return <form className="staff-fields" onSubmit={async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    await dispatch({ type: "editCoupon", code: offer.code, minimum: Math.round(minimum * 100),
      cap: Math.round(cap * 100), percent: Number(percent), expired }, "Coupon updated");
    setBusy(false);
  }}>
    <h3>{offer.code} <small>{offer.uses ?? 0} uses</small></h3>
    <label>Minimum spend (₹)<input required type="number" min="0" step=".01" max="10000000"
      value={minimum} onChange={(e) => setMinimum(e.target.value)} /></label>
    <label>Discount (%)<input required type="number" min="1" max="100"
      value={percent} onChange={(e) => setPercent(e.target.value)} /></label>
    <label>Maximum discount (₹)<input required type="number" min="0" step=".01" max="10000000"
      value={cap} onChange={(e) => setCap(e.target.value)} /></label>
    <label className="staff-check"><input type="checkbox" checked={expired}
      onChange={(e) => setExpired(e.target.checked)} /> Expired</label>
    <button className="btn btn-dark" disabled={busy}>Save {offer.code}</button>
  </form>;
}

export function StaffMerchandising({ products }) {
  const { offers, chapterPicks, dispatch } = useStore();
  return <div className="staff-grid" id="merchandising">
    <section className="staff-panel">
      <h2>Sample coupons</h2>
      {offers.map((offer) => <CouponEditor key={JSON.stringify([offer.code, offer.minimum, offer.cap, offer.percent, offer.expired])}
        offer={offer} dispatch={dispatch} />)}
    </section>
    <section className="staff-panel">
      <h2>Chapter features</h2>
      <p>Choose the first pair in each city’s collection. The campaign photo links to the pair shown.</p>
      <div className="staff-fields">
        {chapters.map((chapter) => {
          const candidates = products.filter((p) => p.category === chapter.category);
          const pick = candidates.find((p) => p.id === chapterPicks?.[chapter.slug]);
          return <label key={chapter.slug}>{chapter.city} · {chapter.category}
            <select value={pick ? String(pick.id) : ""} onChange={(e) => {
              const selected = candidates.find((p) => String(p.id) === e.target.value);
              dispatch({ type: "featureChapter", slug: chapter.slug, productId: selected?.id ?? null }, "Chapter updated");
            }}>
              <option value="">Campaign default</option>
              {candidates.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>;
        })}
      </div>
      <Link className="checkout-link" to="/">View the campaign</Link>
    </section>
  </div>;
}

function StaffOrder({ entry, products, dispatch }) {
  const { id, name, order } = entry;
  const status = order.fulfilment.status;
  const remaining = journey.slice(journey.indexOf(status) + 1);
  const run = (operation) => dispatch({ type: "staffOrder", ownerId: id,
    operation: { orderId: order.id, ...operation } }, "Demo order updated");
  const requests = order.receipt.units.flatMap((unit, index) => {
    if (!order.returns[index]?.kind) return [];
    const line = order.receipt.items.find((item) => item.key === unit.key);
    return [{ unit, index, line }];
  });
  return <details className="staff-order">
    <summary>
      <span><strong>#{order.id} · {name}</strong><small>{order.receipt.items.map((item) => item.name + " × " + item.quantity).join(", ")}</small></span>
      <span>{statuses[status]} <strong>{money(order.receipt.summary.total)}</strong></span>
    </summary>
    <div className="staff-order-body">
      <p>{order.receipt.destination.city} · {order.receipt.destination.pin} · {order.receipt.options.method} delivery</p>
      <p>Demo payment · {order.payment.method.toUpperCase()} · {order.payment.status}</p>
      <div className="order-actions">
        {status !== "cancelled" && remaining.map((target) => <button key={target}
          onClick={() => run({ type: "advanceDelivery", target, expected: status })}>{statuses[target]}</button>)}
        {canCancel(order) && <button onClick={() => {
          if (window.confirm("Cancel demo order #" + order.id + "?")) run({ type: "cancelOrder" });
        }}>Cancel demo order</button>}
      </div>
      {requests.length > 0 && <section>
        <h3>Returns and exchanges</h3>
        <ul className="aftercare-list">{requests.map(({ unit, index, line }) =>
          <AftercareUnit key={index} staff order={order} {...{ unit, index, line, products, run }} />)}</ul>
      </section>}
      {(order.tickets ?? []).length > 0 && <section>
        <h3>Support tickets</h3>
        {order.tickets.map((ticket) => <div className="staff-ticket" key={ticket.id}>
          <p>{ticket.id} · {ticket.topic} · {ticket.status}</p>
          {ticket.status === "open" && <button className="text-btn checkout-link"
            onClick={() => run({ type: "resolveTicket", ticketId: ticket.id })}>Resolve ticket</button>}
        </div>)}
      </section>}
    </div>
  </details>;
}

export function StaffQueue({ entries, products, dispatch }) {
  const [filter, setFilter] = useState("all");
  const matches = entries.filter(({ order }) => {
    if (filter === "support") return order.tickets?.some((ticket) => ticket.status === "open");
    if (filter === "aftercare") return order.returns.some((entry) =>
      ["requested", "approved", "picked up", "inspected", "dispatched"].includes(entry.status));
    return true;
  });
  return <section id="order-queue" className="staff-panel">
    <header className="staff-row"><h2>Order queue <small>{matches.length}</small></h2>
      <label>Show <select value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="all">All demo orders</option><option value="aftercare">Active aftercare</option>
        <option value="support">Open support tickets</option>
      </select></label>
    </header>
    {matches.length ? matches.map((entry) => <StaffOrder key={entry.order.id} {...{ entry, products, dispatch }} />)
      : <p>No demo orders match this view.</p>}
  </section>;
}
