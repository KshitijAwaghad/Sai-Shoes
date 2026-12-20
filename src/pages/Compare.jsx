import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { PairPhoto } from "../components/ProductCard";
import { available } from "../store/catalogue";
import { activities } from "../store/discovery";
import { money, unitPrice } from "../store/pricing";
import { Icon } from "../components/Brand";

const rows = [
  ["Selling price", (p) => money(unitPrice(p))],
  ["Brand", (p) => p.brand],
  ["Category", (p) => p.category],
  ["Activity", (p) => activities(p).join(", ")],
  ["In stock by colour and size", (p) => p.colors.map((color) => {
    const sizes = p.variants.filter((v) => v.color === color && available(v)).map((v) => v.size);
    return <p key={color}>{color}<br />{sizes.length ? [p.sizeSystem, sizes.join(", ")].join(" ") : "Sold out"}</p>;
  })],
];

export default function Compare() {
  const { products, profile, dispatch } = useStore();
  const pairs = profile.compare.map((id) => products.find((p) => p.id === id)).filter(Boolean);
  return (
    <section className="discovery collection">
      <header className="collection-head">
        <h1>Compare<span>.</span></h1>
        <div className="collection-tools">
          <Link to="/shop">{pairs.length < 3 ? "Add pairs" : "Shop all"} <Icon name="arrow" /></Link>
          {pairs.length > 0 && <button className="text-btn" onClick={() => dispatch({ type: "clearHistory", list: "compare" })}>Clear all</button>}
        </div>
      </header>
      {pairs.length < 2 && <p>Choose Compare on up to three pairs in the shop to see them side by side.</p>}
      {pairs.length > 0 && (
        <table className="comparison" aria-label="Selected pairs">
          <thead><tr>{pairs.map((p) => (
            <th key={p.id} scope="col">
              <Link to={"/product/" + p.id} data-return={"compare-" + p.id}>
                <PairPhoto product={p} variant={p.variants.find(available) ?? p.variants[0]} />
                {p.name} ↗
              </Link>
              <button className="text-btn" aria-label={"Remove " + p.name}
                onClick={() => dispatch({ type: "compare", id: p.id })}>Remove</button>
            </th>
          ))}</tr></thead>
          {rows.map(([label, value]) => (
            <tbody key={label}>
              <tr><th scope="rowgroup" colSpan={pairs.length}>{label}</th></tr>
              <tr>{pairs.map((p) => <td key={p.id}>{value(p)}</td>)}</tr>
            </tbody>
          ))}
        </table>
      )}
    </section>
  );
}
