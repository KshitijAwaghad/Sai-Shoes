import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { useCart } from "../context/CartContext";
import { Icon, Wordmark } from "./Brand";

const primary = [
  ["Sneakers", "Sneakers"], ["Sports", "Sports"], ["Formal", "Formal"], ["Outdoor", "Boots"],
];

export default function Navbar() {
  const { products, profile, persona, theme, dispatch } = useStore();
  const { cartCount } = useCart();
  const [panel, setPanel] = useState(null);
  const dialog = useRef(null);
  const location = useLocation();
  const categories = primary.filter(([, category]) => products.some((p) => p.category === category));

  useEffect(() => {
    dialog.current.close();
  }, [location]);

  useEffect(() => {
    if (panel) {
      dialog.current.showModal();
      dialog.current.querySelector("input, nav a")?.focus();
    }
  }, [panel]);

  return (
    <header className="masthead">
      <a className="skip-link" href="#main">Skip to content</a>
      <button className="nav-icon menu-toggle" onClick={() => setPanel("menu")} aria-label="Open menu"
        aria-haspopup="dialog" aria-expanded={panel === "menu"}><Icon name="menu" /></button>
      <Link to="/" aria-label="Sai Shoes home" className="home-link"><Wordmark /></Link>
      <nav className="primary-links" aria-label="Shop">
        <Link to="/shop">Shop all</Link>
        {categories.map(([label, category]) => <Link key={category} to={"/shop?category=" + category}>{label}</Link>)}
      </nav>
      <span className="demo-mark">Demo<span> store</span></span>
      <div className="header-tools">
        <button className="nav-icon" aria-label="Search" aria-haspopup="dialog" onClick={() => setPanel("search")}>
          <Icon name="search" />
        </button>
        <Link className="nav-icon desktop-tool" to="/wishlist" aria-label={"Saved pairs (" + profile.wishlist.length + ")"}>
          <Icon name="heart" filled={profile.wishlist.length > 0} />
        </Link>
        <Link className="nav-icon desktop-tool" to="/login" aria-label={"Account · " + persona.name}>
          <Icon name="account" />
        </Link>
        <Link to="/cart" className="bag-link" aria-label={"Bag (" + cartCount + ")"}>
          <Icon name="bag" /><span>Bag </span>({cartCount})
        </Link>
      </div>
      <dialog ref={dialog} className="nav-panel" aria-label={panel === "menu" ? "Menu" : "Search catalogue"}
        onClose={() => setPanel(null)} onClick={(event) => {
          if (event.target === dialog.current || event.target.closest("a")) dialog.current.close();
        }}>
        <div className="panel-inner">
          <button className="nav-icon panel-close" aria-label="Close" onClick={() => dialog.current.close()}>
            <Icon name="close" />
          </button>
          {panel === "search" && <SearchForm />}
          {panel === "menu" && (
            <nav className="mobile-links" aria-label="Site">
              <Link to="/shop">Shop all</Link>
              {categories.map(([label, category]) => <Link key={category} to={"/shop?category=" + category}>{label}</Link>)}
              <Link to="/wishlist">Saved pairs ({profile.wishlist.length})</Link>
              <Link to="/login">Account · {persona.name}</Link>
              <Link to={persona.role === "admin" ? "/admin/dashboard" : "/admin/login"}>Staff view</Link>
              <button className="text-btn" onClick={() => dispatch({ type: "theme" })}>
                {theme === "dark" ? "Light" : "Dark"} mode
              </button>
            </nav>
          )}
        </div>
      </dialog>
    </header>
  );
}

function SearchForm() {
  const navigate = useNavigate();
  return (
    <form role="search" className="search-form" action="/shop" onSubmit={(event) => {
      event.preventDefault();
      const query = new FormData(event.currentTarget).get("q").trim();
      navigate(query ? "/shop?q=" + encodeURIComponent(query) : "/shop");
    }}>
      <label htmlFor="query">Find a pair</label>
      <div>
        <input type="search" id="query" name="q" placeholder="Model, brand or category" maxLength="70" required />
        <button type="submit">Search</button>
      </div>
    </form>
  );
}
