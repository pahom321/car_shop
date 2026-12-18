import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function Navbar() {
  const { user } = useAuth();

  return (
    <header className="navbar">
      <NavLink className="brand-logo" to="/" aria-label="Motive — главная">
        <img className="brand-logo-image" src="/images/logo.svg" alt="" />
      </NavLink>
      <nav className="nav-links">
        <NavLink to="/">Главная</NavLink>
        <NavLink to="/catalog">Автомобили</NavLink>
        <NavLink to="/reviews">Отзывы</NavLink>
        <NavLink to="/contacts">Контакты</NavLink>
        {user?.role === "admin" && <NavLink to="/admin">Админ-панель</NavLink>}
      </nav>
      {user ? (
        <NavLink className="nav-account" to="/account">{user.name}</NavLink>
      ) : (
        <div className="nav-auth-actions">
          <NavLink className="nav-account" to="/account">Войти</NavLink>
          <NavLink className="nav-register" to="/account?mode=register">Регистрация</NavLink>
        </div>
      )}
    </header>
  );
}
