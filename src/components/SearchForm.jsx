import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { choices, matchesSearch, shopUrl } from "../store/discovery";
import { money, unitPrice } from "../store/pricing";
import { Icon } from "./Brand";

export default function SearchForm() {
  const { products, profile, dispatch } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const term = query.trim();
  const options = choices(products);
  const groups = ["category", "brand", "activity"].flatMap((key) =>
    options[key].filter((value) => value.toLowerCase().includes(term.toLowerCase()))
      .map((value) => ({ key, value }))).slice(0, 3);
  const matches = products.filter((p) => matchesSearch(p, term)).slice(0, 5);
  const remember = (value) => dispatch({ type: "search", query: value });

  function move(event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = [...event.currentTarget.querySelectorAll("input, a")];
    const index = links.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    links[(index + (event.key === "ArrowDown" ? 1 : -1) + links.length) % links.length].focus();
  }

  return (
    <div className="search-body" onKeyDown={move}>
      <form role="search" className="search-form" action="/shop" onSubmit={(event) => {
        event.preventDefault();
        if (term) remember(term);
        navigate(shopUrl({ q: term }));
      }}>
        <label htmlFor="query">Find a pair</label>
        <div>
          <input type="search" id="query" name="q" placeholder="Model, brand or category" maxLength="70"
            autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} required />
          <button type="submit">Search</button>
        </div>
      </form>
      {term ? (
        <section className="suggestions" aria-label="Search suggestions">
          <p className="field-label" role="status">{matches.length || groups.length ? "Suggestions" : "No matching pairs"}</p>
          {groups.map(({ key, value }) => (
            <Link key={key + value} to={shopUrl({ [key]: value })} onClick={() => remember(value)}>
              {value}<small>{key}</small>
            </Link>
          ))}
          {matches.map((p) => (
            <Link key={p.id} to={"/product/" + p.id} onClick={() => remember(p.name)}>
              <span>{p.name} <small>{p.brand}</small></span>{money(unitPrice(p))}
            </Link>
          ))}
          {!matches.length && !groups.length && <Link to="/shop">Browse all pairs <Icon name="arrow" /></Link>}
        </section>
      ) : (
        <section className="suggestions" aria-label="Search shortcuts">
          {profile.searches.length > 0 && <>
            <div className="search-history"><h2>Recent searches</h2>
              <button className="text-btn text-link" onClick={() => dispatch({ type: "clearHistory", list: "searches" })}>Clear history</button>
            </div>
            {profile.searches.map((q) => <Link key={q} to={shopUrl({ q })} onClick={() => remember(q)}>{q}<Icon name="arrow" /></Link>)}
          </>}
          <Link to="/finder">Shoe finder <Icon name="arrow" /></Link>
          <Link to="/wishlist?view=recent">Recently viewed <Icon name="arrow" /></Link>
        </section>
      )}
    </div>
  );
}
