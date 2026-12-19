import { useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";
import { useStore } from "./context/StoreContext";
import Saved from "./pages/Saved";

export default function App() {
  const { products } = useStore();
  const location = useLocation();
  const navigation = useNavigationType();

  useLayoutEffect(() => {
    if (navigation === "PUSH" && !location.hash) window.scrollTo(0, 0);
  }, [location, navigation]);

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-main" id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home products={products} />} />
          <Route path="/shop" element={<Shop key={location.key} products={products} />} />
          <Route path="/wishlist" element={<Saved />} />
          <Route path="/product/:id" element={<ProductDetails products={products} />} />
          <Route path="/cart" element={<Cart />} />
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
