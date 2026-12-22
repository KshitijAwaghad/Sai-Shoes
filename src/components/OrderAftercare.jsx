import { useState } from "react";
import ShopDialog from "./ShopDialog";
import { fits, reasons, replacements, statuses, topics, unitLabel } from "../store/orders";
import { available } from "../store/catalogue";
import { money } from "../store/pricing";

const nextLabel = {
  requested: "Approve", approved: "Simulate pickup", "picked up": "Pass inspection",
  inspected: "Complete refund", dispatched: "Deliver replacement",
};

function Request({ line, products, unit, onClose, send }) {
  const [kind, setKind] = useState("return");
  const [sku, setSku] = useState("");
  const [reason, setReason] = useState("");
  const choices = replacements(products, line);
  const canExchange = choices.some(available);
  return <ShopDialog title="Request aftercare" onClose={onClose}>
    <form className="order-form" onSubmit={async (e) => {
      e.preventDefault();
      if (await send({ type: "requestAftercare", kind, sku, reason })) onClose();
    }}>
      <label>Request type
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="return">Return</option>
          <option value="exchange" disabled={!canExchange}>Size exchange</option>
        </select>
      </label>
      {!canExchange && <p>There’s no same-colour replacement size available at the original selling price.</p>}
      {kind === "exchange" ? <label>Replacement size
        <select required value={sku} onChange={(e) => setSku(e.target.value)}>
          <option value="">Choose a size</option>
          {choices.map((v) => <option key={v.sku} disabled={!available(v)} value={v.sku}>
            {v.size}{!available(v) && " · Sold out"}
          </option>)}
        </select>
      </label> : <p>Eligible demo refund · {money(unit.net)}</p>}
      <label>Sample reason
        <select required value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Choose a reason</option>
          {reasons.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <button className="bag-action">Submit request</button>
    </form>
  </ShopDialog>;
}

function Review({ onClose, send }) {
  const [stars, setStars] = useState("");
  const [fit, setFit] = useState("");
  return <ShopDialog title="Fit review" onClose={onClose}>
    <form className="order-form" onSubmit={async (e) => {
      e.preventDefault();
      if (await send({ type: "fitReview", stars: Number(stars), fit })) onClose();
    }}>
      <label>Stars
        <select required value={stars} onChange={(e) => setStars(e.target.value)}>
          <option value="">Choose a rating</option>
          {[5, 4, 3, 2, 1].map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label>Fit
        <select aria-label="Fit" required value={fit} onChange={(e) => setFit(e.target.value)}>
          <option value="">Choose a fit</option>
          {fits.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <button className="bag-action">Save fit review</button>
    </form>
  </ShopDialog>;
}

export function AftercareUnit({ line, unit, index, order, products, canRequest, run, staff = false }) {
  const [dialog, setDialog] = useState("");
  const entry = order.returns[index];
  const review = order.reviews?.[index];
  const canStart = canRequest && ["none", "rejected", "cancelled"].includes(entry.status);
  const next = entry.kind === "exchange" && entry.status === "inspected" ? "Dispatch replacement" : nextLabel[entry.status];
  const send = (values) => run({ index, ...values });
  const step = (value) => send({ type: "stepAftercare", step: value, caseId: entry.id, expected: entry.status });
  return <li className="aftercare-unit">
    <h3>{unitLabel(line, index)}</h3>
    {entry.kind && <p>{entry.kind === "exchange" ? "Size exchange" : "Return"} · {statuses[entry.status]}</p>}
    {entry.replacement && <p>Replacement {entry.replacement.shipmentId} · Size {entry.replacement.size}</p>}
    {entry.resolution && <p>{entry.resolution}</p>}
    {entry.refund !== undefined && <p>Demo refund completed · {money(entry.refund)}</p>}
    {review && <p>Fit review · {review.stars}/5 · {review.fit}</p>}
    <div className="order-actions">
      {canStart && <button onClick={() => setDialog("request")}>Request return or exchange</button>}
      {!staff && !review && <button onClick={() => setDialog("review")}>Leave fit review</button>}
      {next && <button onClick={() => step("advance")}>{next}</button>}
      {["requested", "approved", "picked up"].includes(entry.status) &&
        <button onClick={() => step("reject")}>Simulate rejection</button>}
      {!staff && ["requested", "approved"].includes(entry.status) && <button onClick={() => step("cancel")}>Cancel request</button>}
    </div>
    {dialog === "request" && <Request line={line} products={products} unit={unit} send={send} onClose={() => setDialog("")} />}
    {dialog === "review" && <Review send={send} onClose={() => setDialog("")} />}
  </li>;
}

export function Support({ order, run }) {
  const [topic, setTopic] = useState("");
  return <section className="order-section">
    <h2>Support</h2>
    <form className="order-form" onSubmit={async (e) => {
      e.preventDefault();
      if (await run({ type: "orderSupport", topic })) setTopic("");
    }}>
      <label>Sample topic
        <select required value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">Choose a topic</option>
          {topics.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <button className="buy-action">Open demo ticket</button>
    </form>
    {(order.tickets ?? []).map((ticket) => <p key={ticket.id}>{ticket.topic} · {ticket.id} · {ticket.status}</p>)}
  </section>;
}
