import { useStore } from "./StoreContext";
import { resolveLine } from "../store/state";
import { quote, unitPrice } from "../store/pricing";

export function useCart() {
  const { products, profile, offers, dispatch } = useStore();
  const cartItems = profile.bag.map((line) => resolveLine(products, line));
  const ready = cartItems.filter((line) => !line.issue);
  return {
    cartItems,
    cartCount: cartItems.reduce((sum, item) => sum + item.quantity, 0),
    summary: quote(ready, "", "standard", offers),
    addToCart: (product, choices) => dispatch({
      type: "add", id: product.id, unit: unitPrice(product), ...choices,
    }, choices.key ? "Cart updated" : "Added to cart"),
    removeFromCart: (key) => dispatch({ type: "remove", key }, "Removed from cart"),
    updateQuantity: (key, delta) => dispatch({ type: "quantity", key, delta }),
    isWishlisted: (id) => profile.wishlist.includes(id),
    toggleWishlist: (id) => dispatch({ type: "wishlist", id },
      profile.wishlist.includes(id) ? "Removed from saved pairs" : "Pair saved"),
  };
}
