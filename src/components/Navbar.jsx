import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { useCart } from "../context/CartContext";
import SearchForm from "./SearchForm";
import { Icon, Wordmark } from "./Brand";

const primary = [
  ["Sneakers", "Sneakers"], ["Sports", "Sports"], ["Formal", "Formal"], ["Outdoor", "Boots"],
];

export default function Navbar() {
  const { products, profile, persona, theme, dispatch, readyCount } = useStore();
  const { cartCount } = useCart();
  const [panel, setPanel] = useState(null);
  const dialog = useRef(null);
  const location = useLocation();
  const categories = primary.filter(([, category]) => products.some((p) => p.category === category));

  useEffect(() => {
    dialog.current?.close();
    setPanel(null);
  }, [location]);

  useEffect(() => {
    if (panel) {
      dialog.current.showModal();
      dialog.current.querySelector("input, nav a")?.focus();
    }
  }, [panel]);

  const tracking = location.pathname.startsWith("/orders/");
  if (location.pathname === "/checkout" || tracking) {
    const direct = new URLSearchParams(location.search).get("mode") === "now";
    const back = tracking ? "/orders" : direct ? "/cart?mode=now" : "/cart";
    return (
      <header className="masthead checkout-mast">
        <a className="skip-link" href="#main">Skip to content</a>
        <Link className="nav-icon" aria-label={tracking ? "Back to my orders" : "Back to selection"} to={back}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22 12H2m8-8-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </Link>
        <Link to="/" aria-label="Sai Shoes home" className="home-link"><Wordmark /></Link>
        <span className="demo-mark">Demo<span> store</span></span>
      </header>
    );
  }

  return (
    <header className="masthead">
      <a className="skip-link" href="#main">Skip to content</a>
      <button className="nav-icon menu-toggle" onClick={() => setPanel("menu")} aria-label="Open menu"
        aria-haspopup="dialog" aria-expanded={panel === "menu"}><Icon name="menu" />{readyCount > 0 && <span className="stock-dot" />}</button>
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
        <Link className="nav-icon desktop-tool saved-tool" to="/wishlist" aria-label={"Saved pairs (" + profile.wishlist.length + ")" + (readyCount ? ", back in stock" : "")}>
          <Icon name="heart" filled={profile.wishlist.length > 0} />
          {readyCount > 0 && <span className="stock-dot" />}
        </Link>
        <Link className="nav-icon desktop-tool" to="/login" aria-label={"Account · " + persona.name}>
          <Icon name="account" />
        </Link>
        <Link to="/cart" className="bag-link" aria-label={"Bag (" + cartCount + ")"}>
          <Icon name="bag" /><span>Bag </span><b className="bag-count" key={cartCount}>({cartCount})</b>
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
              <Link to="/finder">Shoe finder</Link>
              <Link to="/compare">Compare ({profile.compare.length})</Link>
              <Link to="/wishlist">Saved pairs ({profile.wishlist.length})</Link>
              <Link to="/wishlist?view=alerts">Restock alerts{readyCount > 0 && " (" + readyCount + " ready)"}</Link>
              <Link to="/orders">My orders</Link>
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
