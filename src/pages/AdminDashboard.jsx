import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { personas } from "../store/state";
import { orderQueue, staffMetrics } from "../store/staff";
import { StaffMerchandising, StaffOverview, StaffQueue } from "../components/StaffPanels";
import { ResetDemo } from "./Login";
import ProductImage from "../components/ProductImage";
import { useStore } from "../context/StoreContext";
import { money, unitPrice } from "../store/pricing";
import { localImage } from "../store/catalogue";
import { StockControl } from "../components/Restock";

const emptyForm = {
  name: "", brand: "", price: "", discount: "0", category: "", sizes: "", colors: "", rating: "", image: "",
};

const inputs = [
  ["name", "Name"], ["brand", "Brand"], ["category", "Category"],
  ["price", "List price (₹)", { type: "number", min: 1 }],
  ["discount", "Discount (%)", { type: "number", min: 0, max: 100, step: "any" }],
  ["rating", "Sample rating (optional)", { type: "number", min: 1, max: 5, step: "0.1", required: false }],
  ["sizes", "Sizes", { placeholder: "6, 7, 8" }], ["colors", "Colours", { placeholder: "Black, White" }],
  ["image", "Default local image (optional)", { required: false, placeholder: "/products/model.webp" }],
];

export default function AdminDashboard({ products }) {
  const { dispatch, staffProfiles } = useStore();
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState([]);
  const [mediaOpen, setMediaOpen] = useState(false);
  const editor = useRef(null);
  const queue = orderQueue(staffProfiles, personas);
  const metrics = staffMetrics(queue, products);
  const palette = [...new Set(form.colors.split(",").map((item) => item.trim()).filter(Boolean))];

  function edit(product) {
    setEditing(product);
    setError("");
    setForm(product ? Object.fromEntries(Object.keys(emptyForm).map((field) =>
      [field, String(product[field] ?? "")])) : emptyForm);
    setImages(product?.colorImages ?? []);
    setMediaOpen(false);
    if (product) requestAnimationFrame(() => {
      editor.current?.scrollIntoView();
      editor.current?.querySelector("input")?.focus({ preventScroll: true });
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const sizes = form.sizes.split(",").map(Number);
    const colors = form.colors.split(",").map((item) => item.trim());
    if (sizes.some((size) => !Number.isFinite(size) || size <= 0) || colors.some((color) => !color)) {
      return setError("Use positive sizes and named colours separated by commas.");
    }
    if (form.image && form.image !== editing?.image && !localImage(form.image)) {
      return setError("Use an image from /products/ or leave it blank.");
    }
    const fields = { ...form, price: Number(form.price), discount: Number(form.discount),
      rating: form.rating ? Number(form.rating) : null, sizes, colors,
      colorImages: images.filter((entry) => colors.includes(entry.color)) };
    setError("");
    setBusy(true);
    const saved = await dispatch({ type: "saveProduct", id: editing?.id, fields }, "Product saved");
    setBusy(false);
    if (saved) edit(null);
  }

  async function remove(product) {
    if (!window.confirm("Remove " + product.name + " from the demo catalogue?")) return;
    if (await dispatch({ type: "deleteProduct", id: product.id }, "Product removed") && editing?.id === product.id) edit(null);
  }

  return (
    <section className="staff-page">
      <div className="staff-banner">
        <div><p className="eyebrow">Staff view · Sample data</p><h1>Admin Dashboard</h1>
          <p>Manage the demo catalogue and orders in this browser.</p></div>
        <Link to="/login" className="checkout-link">Switch to shopper ↗</Link>
      </div>
      <nav className="staff-nav" aria-label="Staff sections">
        <a href="#staff-overview">Overview</a><a href="#catalogue">Catalogue</a>
        <a href="#merchandising">Chapters and coupons</a><a href="#order-queue">Orders and support</a>
      </nav>
      <div className="staff-inner">
      <section id="staff-overview" aria-label="Sample analytics"><StaffOverview metrics={metrics} /></section>
      <section id="catalogue" className="staff-panel">
      <form ref={editor} className="admin-form" onSubmit={handleSubmit}>
        <h2>{editing ? "Edit Product" : "Add Product"}</h2>
        <div className="admin-grid">
          {inputs.map(([name, label, options]) => (
            <label key={name}>{label}
              <input required {...options} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
            </label>
          ))}
        </div>
        <details className="staff-media" open={mediaOpen} onToggle={(e) => setMediaOpen(e.currentTarget.open)}>
          <summary>Images by colour</summary>
          <p className="tiny muted">Assign a different local photo to each colour. Clear a colour’s path to use a placeholder.</p>
          {mediaOpen && palette.map((color) => {
            const value = images.find((entry) => entry.color === color)?.src;
            const original = editing?.variants.find((variant) => variant.color === color)?.images[0];
            const preview = value ?? original ?? "";
            return <div className="staff-media-row" key={color}>
              <ProductImage product={{ category: form.category, alt: form.name + " · " + color }} src={preview} />
              <label>{color} image
                <input value={preview} placeholder="/products/model.webp" onChange={(e) =>
                  setImages([...images.filter((entry) => entry.color !== color), { color, src: e.target.value.trim() }])} />
              </label>
            </div>;
          })}
          {!palette.length && <p>Add a colour to the product first.</p>}
        </details>
        {error && <p role="alert">{error}</p>}
        <button className="btn btn-dark" disabled={busy}>{editing ? "Update Product" : "Add Product"}</button>
        {editing && <button className="btn btn-light" type="button" onClick={() => edit(null)}>Cancel</button>}
      </form>
      <div className="admin-table-wrap">
        <h2>Product Management</h2>
        <table className="admin-table">
          <thead><tr><th>Name</th><th>Brand</th><th>Selling price</th><th>Category</th><th>Actions</th></tr></thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td><span>{product.name}</span><StockControl product={product} /></td><td>{product.brand}</td><td>{money(unitPrice(product))}</td>
                <td>{product.category}</td>
                <td className="action-cell">
                  <button onClick={() => edit(product)}>Edit</button>
                  <button onClick={() => remove(product)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </section>
      <StaffMerchandising products={products} />
      <StaffQueue entries={queue} products={products} dispatch={dispatch} />
      <section className="staff-panel">
        <h2>Reset this browser’s demo</h2>
        <p>Clears demo orders, tickets, settings and profile activity, and restores the starter catalogue.</p>
        <ResetDemo />
      </section>
      </div>
    </section>
  );
}
