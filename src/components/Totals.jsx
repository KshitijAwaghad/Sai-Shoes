import { money } from "../store/pricing";

export default function Totals({ estimate: { summary, options, deliverable, items } }) {
  return (
    <div className="totals" aria-live="polite" aria-atomic="true">
      <div className={items.length === 1 && !summary.discount ? "summary-row single-subtotal" : "summary-row"}>
        <span>Subtotal</span><span>{money(summary.subtotal)}</span>
      </div>
      {summary.discount > 0 && <div className="summary-row">
        <span>{options.code}</span><span>−{money(summary.discount)}</span>
      </div>}
      <div className="summary-row">
        <span>{options.method === "standard" ? "Standard" : "Express"} delivery</span>
        <span>{!deliverable ? "Unavailable" : !summary.subtotal ? "—" : summary.delivery ? money(summary.delivery) : "Free"}</span>
      </div>
      <div className="summary-row total"><span>Total</span><span>{deliverable ? money(summary.total) : "—"}</span></div>
    </div>
  );
}
