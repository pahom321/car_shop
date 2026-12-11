import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function Navbar() {
  const { user } = useAuth();

  return (
    <header className="navbar">
      <NavLink className="brand-logo" to="/">MOTIVE<span>.</span></NavLink>
      <nav className="nav-links">
        <NavLink to="/">Главная</NavLink>
        <NavLink to="/catalog">Автомобили</NavLink>
        <NavLink to="/reviews">Отзывы</NavLink>
        <NavLink to="/contacts">Контакты</NavLink>
        {user?.role === "admin" && <NavLink to="/admin">Админ-панель</NavLink>}
      </nav>
      <NavLink className="nav-account" to="/account">{user ? user.name : "Войти"}</NavLink>
    </header>
  );
}
