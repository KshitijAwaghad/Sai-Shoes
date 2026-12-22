import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { Wordmark } from "./Brand";

export default function Footer() {
  const { products, persona, theme, dispatch } = useStore();
  const categories = [...new Set(products.map((product) => product.category))];
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <Link to="/" aria-label="Sai Shoes home"><Wordmark /></Link>
        <p>Demo store. No money moves.<br />Nothing ships.</p>
      </div>
      <div>
        <h2>Shop</h2>
        <Link to="/shop">Shop all</Link>
        {categories.map((category) => <Link key={category} to={"/shop?category=" + encodeURIComponent(category)}>{category}</Link>)}
      </div>
      <div>
        <h2>Your pairs</h2>
        <Link to="/wishlist">Saved</Link>
        <Link to="/wishlist?view=recent">Recently viewed</Link>
        <Link to="/wishlist?view=alerts">Restock alerts</Link>
        <Link to="/compare">Compare pairs</Link>
        <Link to="/finder">Shoe finder</Link>
        <Link to="/cart">Bag</Link>
        <Link to="/orders">My orders</Link>
        <Link to="/login">Account · {persona.name}</Link>
      </div>
      <div>
        <h2>Demo tools</h2>
        <Link to="/login">Switch profile</Link>
        <Link to="/admin/login">Staff view</Link>
        {persona.role === "admin" && <Link to="/admin/dashboard">Dashboard</Link>}
        <button className="text-btn" onClick={() => dispatch({ type: "theme" })}>
          {theme === "dark" ? "Light" : "Dark"} mode
        </button>
      </div>
    </footer>
  );
}
