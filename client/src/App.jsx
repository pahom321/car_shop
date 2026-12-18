import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./pages/Navbar";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import Contacts from "./pages/Contacts";
import Account from "./pages/Account";
import Admin from "./pages/Admin";
import CarDetails from "./pages/CarDetails";
import Reviews from "./pages/Reviews";
import { AuthProvider, useAuth } from "./auth/AuthContext";

function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return <section className="account-page"><p className="empty-note">Проверяем доступ...</p></section>;
  return user?.role === "admin" ? <Admin /> : <Navigate to="/account" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="app-wrapper">
          <Navbar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/catalog" element={<Catalog />} />
              <Route path="/catalog/:id" element={<CarDetails />} />
              <Route path="/contacts" element={<Contacts />} />
              <Route path="/reviews" element={<Reviews />} />
              <Route path="/account" element={<Account />} />
              <Route path="/admin" element={<AdminRoute />} />
            </Routes>
          </main>
          <footer className="footer">
            <a className="brand-logo" href="/" aria-label="Motive — главная">
              <img className="brand-logo-image" src="/images/logo.svg" alt="" />
            </a>
            <p>Автомобили, которые подходят вам.</p>
          </footer>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
