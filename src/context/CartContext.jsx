import { useStore } from "./StoreContext";
import { estimate } from "../store/bag";
import { unitPrice } from "../store/pricing";

export function useCart() {
  const { products, profile, offers, dispatch } = useStore();
  const { items: cartItems, summary } = estimate(products, profile, offers);
  return {
    cartItems,
    cartCount: cartItems.reduce((sum, item) => sum + item.quantity, 0),
    summary,
    addToCart: (product, choices) => dispatch({
      type: "add", id: product.id, unit: unitPrice(product), ...choices,
    }, choices.key ? "Bag updated" : "Added to bag · " + product.name + " · " + choices.color + " · Size " + choices.size),
    buyNow: (product, choices) => dispatch({
      type: "buyNow", id: product.id, unit: unitPrice(product), ...choices,
    }),
    removeFromCart: (key) => dispatch({ type: "remove", key }, "Removed from bag"),
    updateQuantity: (key, delta) => dispatch({ type: "quantity", key, delta }),
    isWishlisted: (id) => profile.wishlist.includes(id),
    toggleWishlist: (id) => dispatch({ type: "wishlist", id },
      profile.wishlist.includes(id) ? "Removed from saved pairs" : "Pair saved"),
  };
}
