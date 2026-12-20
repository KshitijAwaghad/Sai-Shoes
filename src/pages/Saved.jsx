import { Link, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useStore } from "../context/StoreContext";
import { Icon } from "../components/Brand";

const views = [["saved", "Saved pairs"], ["recent", "Recently viewed"], ["alerts", "Restock alerts"]];

export default function Saved() {
  const { products, profile, persona, dispatch, alerts, readyCount } = useStore();
  const [params] = useSearchParams();
  const [view, title] = views.find(([id]) => id === params.get("view")) ?? views[0];
  const ids = view === "recent" ? profile.recent : profile.wishlist;
  return (
    <section className="discovery collection saved">
      <header className="collection-head">
        <h1>{title}<span>.</span></h1>
        <div className="collection-tools">
          <Link to="/shop">Shop all <Icon name="arrow" /></Link>
          <Link to="/compare">Compare ({profile.compare.length})</Link>
        </div>
      </header>
      <nav className="saved-nav" aria-label={persona.name + "’s pairs"}>
        {views.map(([key, name]) => (
          <Link key={key} to={key === "saved" ? "/wishlist" : "/wishlist?view=" + key}
            aria-current={view === key ? "page" : undefined}>
            {name}{key === "alerts" && readyCount > 0 && " (" + readyCount + " ready)"}
          </Link>
        ))}
      </nav>
      {view === "alerts" ? <>
        <p>Alerts for {persona.name} appear only in this demo. Choose a sold-out size on a product page to follow it.</p>
        {!alerts.length && <p>No sizes on watch yet.</p>}
        {alerts.map((alert) => (
          <article className="stock-row" key={alert.sku}>
            <div>
              <strong>{alert.product ? <Link to={"/product/" + alert.id} data-return={alert.sku}>{alert.product.name} ↗</Link> : alert.name}</strong>
              <p>{alert.color} · Size {alert.size}</p>
            </div>
            <span>{alert.ready ? "Back in stock" : alert.variant?.active ? "Waiting for stock" : "No longer listed"}</span>
            <button className="text-btn text-link" onClick={() => dispatch({ type: "alert", sku: alert.sku })}>Remove</button>
          </article>
        ))}
      </> : <>
        {view === "recent" && (ids.length ?
          <button className="text-btn text-link clear-views" onClick={() => dispatch({ type: "clearHistory", list: "recent" })}>Clear recently viewed</button> :
          <p>Pairs you open will appear here.</p>)}
        {view === "saved" && !ids.length && <p>Use the heart on any pair to save it here.</p>}
        <div className="pair-grid">
          {ids.map((id) => {
            const product = products.find((p) => p.id === id);
            return product ? <ProductCard key={id} product={product} /> : (
              <div key={id} className="repair">
                <p>Pair #{id} is no longer available.</p>
                <button className="text-btn text-link" onClick={() => dispatch({ type: "wishlist", id })}>Remove</button>
              </div>
            );
          })}
        </div>
      </>}
    </section>
  );
}
