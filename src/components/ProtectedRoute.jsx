import { Navigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";

function ProtectedRoute({ children, role }) {
  const { persona: user } = useStore();

  if (user.role === "guest") return <Navigate to={role === "admin" ? "/admin/login" : "/login"} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;

  return children;
}

export default ProtectedRoute;
