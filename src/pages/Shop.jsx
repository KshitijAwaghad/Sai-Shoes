import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { unitPrice, money } from "../store/pricing";

const ITEMS_PER_PAGE = 8;

function Shop({ products }) {
  const [searchParams] = useSearchParams();
  const queryCategory = searchParams.get("category") || "";
  const [query, setQuery] = useState(searchParams.get("q")?.trim() ?? "");

  const [selectedCategory, setSelectedCategory] = useState(queryCategory);
  const [selectedSize, setSelectedSize] = useState(searchParams.get("size") ?? "");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const ceiling = Math.max(10000, ...products.map((product) => Math.ceil(unitPrice(product) / 10000) * 100));
  const [limit, setLimit] = useState(null);
  const maxPrice = limit ?? ceiling;
  const [sortBy, setSortBy] = useState("featured");
  const [currentPage, setCurrentPage] = useState(1);

  const categories = [...new Set(products.map((p) => p.category))];
  const brands = [...new Set(products.map((p) => p.brand))];
  const colors = [...new Set(products.flatMap((p) => p.colors))];
  const sizes = [...new Set(products.flatMap((p) => p.sizes))].sort((a, b) => a - b);

  const filteredProducts = useMemo(() => {
    let list = products.filter((product) => {
      const matches = [product.name, product.brand, product.category].some((value) =>
        value.toLowerCase().includes(query.toLowerCase()));
      const categoryMatch = selectedCategory ? product.category === selectedCategory : true;
      const sizeMatch = selectedSize ? product.sizes.includes(Number(selectedSize)) : true;
      const brandMatch = selectedBrand ? product.brand === selectedBrand : true;
      const colorMatch = selectedColor ? product.colors.includes(selectedColor) : true;
      const priceMatch = unitPrice(product) <= maxPrice * 100;
      return matches && categoryMatch && sizeMatch && brandMatch && colorMatch && priceMatch;
    });

    if (sortBy === "price-asc") list.sort((a, b) => unitPrice(a) - unitPrice(b));
    if (sortBy === "price-desc") list.sort((a, b) => unitPrice(b) - unitPrice(a));
    if (sortBy === "rating") list = [...list].sort((a, b) => b.rating - a.rating);
    if (sortBy === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));

    return list;
  }, [products, query, selectedCategory, selectedSize, selectedBrand, selectedColor, maxPrice, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const pageNumber = Math.min(currentPage, totalPages);
  const paginatedProducts = filteredProducts.slice((pageNumber - 1) * ITEMS_PER_PAGE, pageNumber * ITEMS_PER_PAGE);

  const resetFilters = () => {
    setQuery("");
    setSelectedCategory("");
    setSelectedSize("");
    setSelectedBrand("");
    setSelectedColor("");
    setLimit(null);
    setSortBy("featured");
    setCurrentPage(1);
  };

  return (
    <section className="section">
      <div className="container shop-layout">
        <aside className="filters" onChange={() => setCurrentPage(1)}>
          <div className="filter-head">
            <h3>Filters</h3>
            <button className="text-btn" onClick={resetFilters}>
              Reset
            </button>
          </div>

          <label htmlFor="category">Category</label>
          <select id="category" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
            <option value="">All</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <label htmlFor="price">Price up to {money(maxPrice * 100)}</label>
          <input id="price" type="range" min="0" max={ceiling} step="100" value={maxPrice} onChange={(e) => setLimit(Number(e.target.value))} />

          <label htmlFor="size">Size</label>
          <select id="size" value={selectedSize} onChange={(e) => setSelectedSize(e.target.value)}>
            <option value="">Any</option>
            {sizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>

          <label htmlFor="brand">Brand</label>
          <select id="brand" value={selectedBrand} onChange={(e) => setSelectedBrand(e.target.value)}>
            <option value="">All</option>
            {brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>

          <label htmlFor="color">Colour</label>
          <select id="color" value={selectedColor} onChange={(e) => setSelectedColor(e.target.value)}>
            <option value="">All</option>
            {colors.map((color) => (
              <option key={color} value={color}>
                {color}
              </option>
            ))}
          </select>
        </aside>

        <div>
          <div className="shop-toolbar">
            <h2>{query ? "Results for “" + query + "”" : "Shop Collection"}</h2>
            <select aria-label="Sort" value={sortBy} onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}>
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Rating</option>
              <option value="name">Name</option>
            </select>
          </div>

          <div className="product-grid">
            {paginatedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {paginatedProducts.length === 0 && <p className="empty-text">No products match these filters.</p>}

          <div className="pagination">
            <button disabled={pageNumber === 1} onClick={() => setCurrentPage(pageNumber - 1)}>
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
              <button key={page} className={page === pageNumber ? "active" : ""} onClick={() => setCurrentPage(page)}>
                {page}
              </button>
            ))}
            <button disabled={pageNumber === totalPages} onClick={() => setCurrentPage(pageNumber + 1)}>
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Shop;
