import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { available } from "../store/catalogue";

export function Restock({ product, color }) {
  const { profile, dispatch } = useStore();
  const sold = product.variants.filter((v) => v.active && v.color === color && !available(v));
  if (!sold.length) return null;
  return (
    <div className="restock">
      <strong>Sold-out sizes</strong>
      <p className="tiny">Get an alert here in the demo when your size returns.</p>
      {sold.map((v) => {
        const watching = profile.alerts.some((alert) => alert.sku === v.sku);
        return (
          <button className="btn btn-light" key={v.sku} aria-pressed={watching}
            onClick={() => dispatch({ type: "alert", id: product.id, sku: v.sku },
              watching ? "Alert removed" : "Restock alert saved")}>
            {watching ? "Stop alert" : "Notify me"} · Size {v.size}
          </button>
        );
      })}
      <Link className="text-link" to="/wishlist?view=alerts">View alerts</Link>
    </div>
  );
}

// Only the stock change needed to exercise alerts. Full staff tools follow later.
export function StockControl({ product }) {
  const { dispatch } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <details className="stock-control" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Stock by size</summary>
      {open && product.variants.filter((v) => v.active).map((v) => (
        <form key={v.sku + ":" + v.stock} onSubmit={(e) => {
          e.preventDefault();
          dispatch({ type: "stock", id: product.id, sku: v.sku,
            stock: Number(e.currentTarget.elements.stock.value) }, "Stock updated");
        }}>
          <label>{v.color} · Size {v.size}
            <input type="number" required name="stock" min={v.held} defaultValue={v.stock} />
          </label>
          <button className="btn btn-light">Update stock</button>
        </form>
      ))}
    </details>
  );
}
