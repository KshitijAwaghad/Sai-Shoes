import { useEffect, useRef, useState } from "react";
import { discover, readFilters } from "../store/discovery";
import { money } from "../store/pricing";
import { Icon } from "./Brand";

export const labels = {
  q: "Search", category: "Category", activity: "Activity", size: "Size",
  brand: "Brand", color: "Colour", min: "From", max: "Up to", available: "In stock only",
};

function Fields({ options, filters, change, prefix = "" }) {
  function select(key) {
    const values = options[key];
    return (
      <label>{labels[key]}
        <select id={prefix + key} value={filters[key]} onChange={(e) => change({ [key]: e.target.value })}>
          <option value="">All</option>
          {filters[key] && !values.includes(filters[key]) && <option>{filters[key]}</option>}
          {values.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
    );
  }

  return (
    <div className="filter-fields">
      {select("category")}
      {select("activity")}
      <fieldset>
        <legend>Size</legend>
        <div className="number-keys">
          {options.size.map((size) => (
            <button type="button" key={size} aria-pressed={String(size) === filters.size}
              onClick={() => change({ size: String(size) === filters.size ? "" : String(size) })}>{size}</button>
          ))}
        </div>
      </fieldset>
      {select("brand")}
      {select("color")}
      <fieldset>
        <legend>Price in ₹</legend>
        <div className="price-bounds">
          {["min", "max"].map((key) => (
            <label key={key}>{labels[key]}
              <input inputMode="numeric" maxLength="8" value={filters[key]}
                placeholder={key === "min" ? "0" : "Any"}
                onChange={(e) => change({ [key]: e.target.value.replace(/\D/g, "") }, true)} />
            </label>
          ))}
        </div>
        <input id={prefix + "price"} type="range" min="0" max={options.ceiling} step="1"
          value={filters.max || options.ceiling} aria-label="Maximum price"
          aria-valuetext={money((filters.max || options.ceiling) * 100)}
          onChange={(e) => change({ max: e.target.value }, true)} />
      </fieldset>
      <label className="in-stock">
        <input type="checkbox" checked={filters.available} onChange={(e) => change({ available: e.target.checked })} />
        In stock only
      </label>
    </div>
  );
}

export function DesktopFilters({ options, filters, update, reset }) {
  return (
    <aside className="shop-facets" aria-label="Filter pairs">
      <div className="filter-head"><h2>Filters</h2><button className="text-btn" onClick={reset}>Reset</button></div>
      <Fields options={options} filters={filters} change={update} />
    </aside>
  );
}

export function MobileFilters({ products, options, filters, update, count }) {
  const ref = useRef(null);
  const [draft, setDraft] = useState(null);
  const total = draft && discover(products, draft).count;
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 901px)");
    const close = () => ref.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  return (
    <div className="mobile-facets">
      <button className="filter-trigger" aria-haspopup="dialog" onClick={() => {
        setDraft(filters);
        ref.current.showModal();
      }}>
        <Icon name="filters" /> Filters{count ? " (" + count + ")" : ""}
      </button>
      <dialog className="filter-sheet" aria-labelledby="filter-title" ref={ref} onClose={() => setDraft(null)}
        onClick={(event) => { if (event.target === ref.current) ref.current.close(); }}>
        <div className="filter-head">
          <h2 id="filter-title">Filters</h2>
          <button className="nav-icon" aria-label="Close filters" onClick={() => ref.current.close()}><Icon name="close" /></button>
        </div>
        {draft && <>
          <Fields filters={draft} options={options} prefix="mobile-" change={(patch) => setDraft({ ...draft, ...patch })} />
          <div className="apply-bar">
            <button className="text-btn" onClick={() => setDraft({ ...readFilters(new URLSearchParams()), sort: filters.sort })}>Reset</button>
            <button className="btn btn-dark" onClick={() => { ref.current.close(); update(draft); }}>
              Apply · <span aria-live="polite">{total} {total === 1 ? "pair" : "pairs"}</span>
            </button>
          </div>
        </>}
      </dialog>
    </div>
  );
}
