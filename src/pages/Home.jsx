import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import ProductImage from "../components/ProductImage";

function Home({ products, allProducts }) {
  const categories = [...new Set(allProducts.map((product) => product.category))].slice(0, 4);
  const featured = allProducts.find((product) => product.variants[0]?.images.length);

  return (
    <div>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="hero-label">Premium Footwear House</p>
            <h1>Minimal design. Maximum presence.</h1>
            <p className="muted">
              Sai Shoes curates elevated silhouettes for modern India. Quiet details, precise fit, timeless finishes.
            </p>
            <div className="hero-actions">
              <Link to="/shop" className="btn btn-dark">
                Shop Collection
              </Link>
              {featured && <Link to={"/product/" + featured.id} className="btn btn-light">
                View {featured.name}
              </Link>}
            </div>
          </div>
          {featured && <div className="hero-image-panel">
            <ProductImage eager product={featured} src={featured.variants[0].images[0]} />
          </div>}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>Featured Picks</h2>
            <Link to="/shop" className="text-link">
              View All
            </Link>
          </div>
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>Shop by Category</h2>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <Link key={category} to={`/shop?category=${encodeURIComponent(category)}`} className="category-card">
                <span>{category}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
}

export default Home;
