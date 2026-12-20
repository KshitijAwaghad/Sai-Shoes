import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { available, campaign, findVariant } from "../store/catalogue";
import { Icon } from "./Brand";
import ProductImage from "./ProductImage";
import Price from "./Price";
import ShopDialog from "./ShopDialog";

// Fictional model chart for this demo. Legacy catalogue sizes have no conversion.
const lengths = new Map([[6, "25.0"], [7, "25.8"], [8, "26.6"], [9, "27.4"], [10, "28.2"]]);

function SizeGuide({ product }) {
  const [open, setOpen] = useState(false);
  const sizes = product.sizes.filter((size) => lengths.has(size));
  if (!campaign.some((item) => item.id === product.id) || !sizes.length) return null;
  return <>
    <button className="text-btn text-link" aria-haspopup="dialog" onClick={() => setOpen(true)}>Size guide</button>
    {open && <ShopDialog title={product.name + " fit guide"} onClose={() => setOpen(false)}>
      <p>Sample measurements for this demo model. Measure from heel to longest toe and use the longer foot.</p>
      <table className="fit-chart">
        <thead><tr><th>UK size</th><th>Foot length (cm)</th></tr></thead>
        <tbody>{sizes.map((size) => <tr key={size}><th scope="row">{size}</th><td>{lengths.get(size)}</td></tr>)}</tbody>
      </table>
    </ShopDialog>}
  </>;
}

export function useSelection(product, line, initialColor) {
  const [chosen, setChosen] = useState(line && product.colors.length > 1
    ? line.color : initialColor ?? product.colors[0]);
  const [size, setSize] = useState(null);
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const color = product.colors.includes(chosen) ? chosen : null;
  const variant = findVariant(product, size, color);
  const preview = variant ?? product.variants.find((v) => v.color === color && v.active);
  function chooseColor(value) {
    setChosen(value);
    setSize(null);
  }
  return { color, size, quantity, variant, preview, chooseColor, setSize, setQuantity };
}

export function VariantPicker({ product, selection, line, direct = false, onSaved, children }) {
  const { addToCart, buyNow, cartItems } = useCart();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { color, size, quantity, variant, chooseColor, setSize, setQuantity } = selection;
  const stock = available(variant);
  const reserved = cartItems.find((item) => item.key !== line?.key && item.sku === variant?.sku && !item.issue);
  const remaining = stock - (reserved?.quantity ?? 0);
  const valid = Number.isSafeInteger(quantity) && quantity > 0 && quantity <= stock;
  const canAdd = valid && quantity <= remaining;
  const editing = Boolean(line);
  const canBuy = direct || (!editing && !onSaved);
  const limit = direct ? stock : remaining;

  async function submit(now) {
    if (busy || !(now ? valid : canAdd)) return;
    setBusy(true);
    setError("");
    const action = now ? buyNow : addToCart;
    const ok = await action(product, { size, color, sku: variant.sku, quantity, key: line?.key });
    setBusy(false);
    if (!ok) return setError("Could not save this selection. Check the current price and stock.");
    if (onSaved) onSaved();
    else if (now) navigate("/cart?mode=now");
    else if (editing) navigate("/cart", { replace: true });
  }

  return (
    <div className="picker">
      {product.colors.length === 1 && color ? <p className="chosen-color">{color}</p> :
        <fieldset>
          <legend>Colour</legend>
          <div className="choice-list">{product.colors.map((value) => (
            <button key={value} aria-pressed={value === color}
              onClick={() => { chooseColor(value); setError(""); }}>{value}</button>
          ))}</div>
        </fieldset>}
      <fieldset className="size-field">
        <legend>Select size{product.sizeSystem && " (" + product.sizeSystem + ")"}</legend>
        <SizeGuide product={product} />
        <div className="choice-list sizes">
          {product.sizes.map((value) => {
            const soldOut = color && !available(findVariant(product, value, color));
            return (
              <button key={value} onClick={() => { setSize(value); setError(""); }}
                aria-pressed={size === value} disabled={!color || soldOut}>
                {value}{soldOut && <small>Sold out</small>}
              </button>
            );
          })}
        </div>
        <p className="choice-status" role="status">
          {!color ? "Choose a colour first." : size === null ? "Choose a size to continue." :
            !stock ? "This size is sold out." : !direct && remaining <= 0 ? "All available units of this size are in your bag." :
            stock + " available · " + color + " · Size " + size}
        </p>
      </fieldset>
      {editing && <>
        <label className="edit-quantity">Quantity
          <input type="number" min="1" max={limit || undefined} disabled={!limit} value={quantity}
            onChange={(e) => setQuantity(e.target.value === "" ? "" : Number(e.target.value))} />
        </label>
        {limit > 0 && !(direct ? valid : canAdd) && <small role="status">Enter a whole quantity from 1 to {limit}.</small>}
      </>}
      {children}
      {error && <p role="alert">{error}</p>}
      <div className="purchase-actions">
        {!direct && <button className="bag-action" disabled={!canAdd || busy} onClick={() => submit(false)}>
          {editing ? "Update bag" : <>Add to bag <span aria-hidden="true">＋</span></>}
        </button>}
        {canBuy && <button className={direct ? "bag-action" : "buy-action"} disabled={!valid || busy} onClick={() => submit(true)}>
          {direct ? "Update selection" : "Buy now"} <Icon name="arrow" />
        </button>}
      </div>
    </div>
  );
}

export function QuickPicker({ product, onClose, line, direct, initialColor }) {
  const selection = useSelection(product, line, initialColor);
  return (
    <ShopDialog title={line ? "Edit pair" : "Quick add"} onClose={onClose}>
      <div className="mini-pair">
        <ProductImage product={product} src={selection.preview?.images[0]} eager />
        <div><h3>{product.name}</h3><Price product={product} /></div>
      </div>
      <VariantPicker product={product} selection={selection} line={line} direct={direct} onSaved={onClose} />
    </ShopDialog>
  );
}
