import { money, unitPrice } from "../store/pricing";

export default function Price({ product }) {
  return (
    <div className="product-price-row">
      <span className="price">{money(unitPrice(product))}</span>
      {product.discount > 0 && <>
        <s className="old-price">{money(product.price * 100)}</s>
        <span className="discount">−{product.discount}%</span>
      </>}
    </div>
  );
}
