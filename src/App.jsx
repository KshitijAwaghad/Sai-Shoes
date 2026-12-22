import { useLayoutEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import { Orders, OrderDetails } from "./pages/Orders";
import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";
import { useStore } from "./context/StoreContext";
import Saved from "./pages/Saved";
import Compare from "./pages/Compare";
import Finder from "./pages/Finder";

export default function App() {
  const { products } = useStore();
  const location = useLocation();
  const navigation = useNavigationType();
  const positions = useRef(new Map());

  function rememberLink(event) {
    const link = event.target.closest("a");
    if (!link) return;
    positions.current.set(location.key, { top: window.scrollY, target: link.dataset.return });
  }

  useLayoutEffect(() => {
    const saved = positions.current.get(location.key);
    if (navigation === "POP" && saved) {
      const link = saved.target && [...document.querySelectorAll("[data-return]")]
        .find((element) => element.dataset.return === saved.target);
      link?.focus({ preventScroll: true });
      window.scrollTo(0, saved.top);
    } else if (navigation === "PUSH" && !location.hash && !location.state?.keepScroll) {
      window.scrollTo(0, 0);
    }
  }, [location, navigation]);

  return (
    <div className="app-shell" onClickCapture={rememberLink}>
      <Navbar />
      <main className="page-main" id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home products={products} />} />
          <Route path="/shop" element={<Shop products={products} />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/finder" element={<Finder products={products} />} />
          <Route path="/wishlist" element={<Saved />} />
          <Route path="/product/:id" element={<ProductDetails products={products} />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin/login" element={<Login staff />} />
          <Route path="/admin/dashboard" element={
            <ProtectedRoute role="admin"><AdminDashboard products={products} /></ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
