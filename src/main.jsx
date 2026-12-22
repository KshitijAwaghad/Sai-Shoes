import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import App from "./App";
import { StoreProvider } from "./context/StoreContext";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "react-toastify/dist/ReactToastify.css";
import "./index.css";
import "./campaign.css";
import "./discovery.css";
import "./purchase.css";
import "./checkout.css";
import "./orders.css";
import "./staff.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <App />
        <ToastContainer position="bottom-right" autoClose={2200} theme="colored" />
      </StoreProvider>
    </BrowserRouter>
  </React.StrictMode>
);
