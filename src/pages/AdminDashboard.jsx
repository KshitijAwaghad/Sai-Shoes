import { useMemo, useState } from "react";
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
  ["image", "Local product image (optional)", { required: false, placeholder: "/products/model.webp" }],
];

export default function AdminDashboard({ products }) {
  const { dispatch } = useStore();
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const average = useMemo(() => products.length
    ? Math.round(products.reduce((sum, product) => sum + unitPrice(product), 0) / products.length)
    : 0, [products]);

  function edit(product) {
    setEditing(product);
    setError("");
    setForm(product ? Object.fromEntries(Object.keys(emptyForm).map((field) =>
      [field, String(product[field] ?? "")])) : emptyForm);
    window.scrollTo({ top: 0 });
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
      rating: form.rating ? Number(form.rating) : null, sizes, colors };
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
    <section className="section container">
      <p className="eyebrow">Staff view / Sample data</p>
      <h1>Admin Dashboard</h1>
      <p className="muted">Changes apply to all demo profiles in this browser.</p>
      <div className="stats-grid">
        <article className="stat-card">Total products<h2>{products.length}</h2></article>
        <article className="stat-card">Average selling price<h2>{money(average)}</h2></article>
        <article className="stat-card">Active brands<h2>{new Set(products.map((p) => p.brand)).size}</h2></article>
      </div>
      <form className="admin-form" onSubmit={handleSubmit}>
        <h2>{editing ? "Edit Product" : "Add Product"}</h2>
        <div className="admin-grid">
          {inputs.map(([name, label, options]) => (
            <label key={name}>{label}
              <input required {...options} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
            </label>
          ))}
        </div>
        <p className="tiny muted">Old external links are retained for reference. Only local, single-colour images can appear in the shop.</p>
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
      <details className="sample-reviews">
        <summary>Mock orders · Static examples</summary>
        <p>ORD-1091 · Rahul Verma · ₹6,799 · Delivered</p>
        <p>ORD-1092 · Neha Iyer · ₹3,899 · Processing</p>
        <p>ORD-1093 · Amit Patel · ₹9,999 · Packed</p>
        <p>ORD-1094 · Sana Khan · ₹2,599 · Shipped</p>
      </details>
    </section>
  );
}
