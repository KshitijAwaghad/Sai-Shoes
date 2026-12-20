import { useNavigate, useSearchParams, Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { DesktopFilters, MobileFilters, labels } from "../components/Filters";
import { Icon } from "../components/Brand";
import { choices, discover, readFilters, shopUrl, sorts } from "../store/discovery";
import { money } from "../store/pricing";
import { useStore } from "../context/StoreContext";

function describe(key, value) {
  if (key === "available") return labels[key];
  if (key === "min" || key === "max") return labels[key] + " " + money(value * 100);
  return key === "size" ? "Size " + value : value;
}

export default function Shop({ products }) {
  const { profile, dispatch } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const filters = readFilters(params);
  const options = choices(products);
  const { items, count, pages, current } = discover(products, filters);
  const applied = Object.keys(labels).filter((key) => filters[key]);
  const selected = profile.compare.map((id) => products.find((p) => p.id === id)).filter(Boolean);

  function update(changes, replace = false) {
    navigate(shopUrl({ ...filters, ...changes, page: 1 }), { replace, state: { keepScroll: true } });
  }

  const reset = () => navigate("/shop", { state: { keepScroll: true } });
  const title = filters.finder ? "Your matches" : filters.q ? "Search results" : filters.category || "All pairs";
  return (
    <section className="collection discovery">
      <header className="collection-head">
        <h1>{title}<span>.</span></h1>
        <div className="collection-tools">
          <Link to="/finder">Shoe finder <Icon name="arrow" /></Link>
          <Link to="/compare">Compare ({selected.length})</Link>
        </div>
      </header>
      <div className="browse">
        <DesktopFilters options={options} filters={filters} update={update} reset={reset} />
        <div className="results">
          <div className="result-bar">
            <strong role="status">{count} {count === 1 ? "pair" : "pairs"}</strong>
            <MobileFilters products={products} options={options} filters={filters} update={update} count={applied.length} />
            <label><span>Sort by</span>
              <select aria-label="Sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
                {Object.entries(sorts).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </label>
          </div>
          {applied.length > 0 && (
            <div className="selections">
              {applied.map((key) => (
                <button key={key} aria-label={"Remove " + describe(key, filters[key])} onClick={() => update({ [key]: key === "available" ? false : "" })}>
                  {describe(key, filters[key])} <Icon name="close" />
                </button>
              ))}
              <button className="text-btn" onClick={reset}>Clear all</button>
            </div>
          )}
          {count ? (
            <div className="pair-grid">
              {items.map((product) => <ProductCard key={product.id} product={product} filters={filters} />)}
            </div>
          ) : (
            <div className="empty-edit">
              <h2>No pairs found</h2>
              <p>{!products.length ? "The demo catalogue is empty." :
                filters.min && filters.max && Number(filters.min) > Number(filters.max)
                  ? "The minimum price is above the maximum. Adjust either price."
                  : "Remove a selection above or start again with the full collection."}</p>
              {products.length > 0 && <button className="btn btn-dark" onClick={reset}>Show all pairs</button>}
            </div>
          )}
          {pages > 1 && <nav className="page-links" aria-label="Results pages">
            {current > 1 && <Link to={shopUrl({ ...filters, page: current - 1 })} aria-label="Previous page">←</Link>}
            {Array.from({ length: pages }, (_, i) => i + 1).map((page) => (
              <Link key={page} aria-current={page === current ? "page" : undefined}
                data-return={"page-" + page} to={shopUrl({ ...filters, page })}>{page}</Link>
            ))}
            {current < pages && <Link to={shopUrl({ ...filters, page: current + 1 })} aria-label="Next page">→</Link>}
          </nav>}
        </div>
      </div>
      {selected.length > 0 && count > 0 && <div className="comparison-bar">
        <span>{selected.map((p) => p.name).join("  /  ")}</span>
        <button className="text-btn" onClick={() => dispatch({ type: "clearHistory", list: "compare" })}>Clear</button>
        <Link to="/compare">Compare ({selected.length}/3) <Icon name="arrow" /></Link>
      </div>}
    </section>
  );
}
