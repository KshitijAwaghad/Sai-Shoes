import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { persona, theme, dispatch } = useStore();
  const { cartCount } = useCart();

  return (
    <header className="navbar-wrap" onKeyDown={(e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        e.currentTarget.querySelector(".menu-btn").focus();
      }
    }}>
      <div className="container navbar">
        <Link to="/" className="logo" onClick={() => setIsOpen(false)}>Sai Shoes</Link>
        <span className="demo-label">Demo store</span>
        <button className="menu-btn" onClick={() => setIsOpen(!isOpen)} aria-label="Toggle menu"
          aria-controls="store-nav" aria-expanded={isOpen}>
          <span /><span /><span />
        </button>
        <nav id="store-nav" className={isOpen ? "nav-links open" : "nav-links"} onClick={() => setIsOpen(false)}>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/shop">Shop</NavLink>
          <NavLink to="/cart">Cart ({cartCount})</NavLink>
          {persona.role === "admin" && <NavLink to="/admin/dashboard">Dashboard</NavLink>}
          <NavLink to="/login">{persona.name} · Switch</NavLink>
          <button className="theme-btn" onClick={() => dispatch({ type: "theme" })}>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </nav>
      </div>
    </header>
  );
}
