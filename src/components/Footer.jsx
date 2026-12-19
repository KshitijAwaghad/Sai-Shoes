import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <p className="footer-logo">Sai Shoes</p>
          <p className="muted">Demo store. No money moves. Nothing ships.</p>
        </div>
        <div>
          <h2>Explore</h2>
          <Link to="/shop">Shop all</Link>
          <Link to="/cart">Cart</Link>
        </div>
        <div>
          <h2>Demo tools</h2>
          <Link to="/login">Switch profile</Link>
          <Link to="/admin/login">Staff view</Link>
        </div>
      </div>
      <div className="footer-copy">© {new Date().getFullYear()} Sai Shoes</div>
    </footer>
  );
}
