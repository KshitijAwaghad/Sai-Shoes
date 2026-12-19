import { useState } from "react";
import { localImage } from "../store/catalogue";

export default function ProductImage({ product, src, className, eager = false }) {
  const [failed, setFailed] = useState("");
  if (!localImage(src) || failed === src) {
    return (
      <div className={"image-placeholder " + (className || "")} role="img" aria-label="Product image unavailable">
        <span>{product?.category || "Archived"}</span>
        <small>Image unavailable</small>
      </div>
    );
  }
  return <img className={className} src={src} width="1000" height="1000" alt={product.alt}
    loading={eager ? "eager" : "lazy"} onError={() => setFailed(src)} />;
}
