import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useStore } from "../context/StoreContext";

export default function Saved() {
  const { products, profile, persona, dispatch } = useStore();
  return (
    <section className="edit saved">
      <p className="eyebrow">{persona.name} / Demo store</p>
      <div className="edit-heading">
        <h1>Saved pairs</h1>
        <Link to="/shop">Shop all</Link>
      </div>
      {!profile.wishlist.length && <p>Use the heart on any pair to save it here.</p>}
      <div className="pair-grid">
        {profile.wishlist.map((id) => {
          const product = products.find((p) => p.id === id);
          return product ? <ProductCard key={id} product={product} /> : (
            <div key={id} className="repair">
              <p>Pair #{id} is no longer available.</p>
              <button className="text-btn text-link" onClick={() => dispatch({ type: "wishlist", id })}>Remove</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
