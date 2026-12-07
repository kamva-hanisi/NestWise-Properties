import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useComparison, useFavorites } from "../hooks/useFavorites.js";
import Icon from "./Icon.jsx";

const links = [
  { label: "Buy", to: "/buy" },
  { label: "Rent", to: "/rent" },
  { label: "Owners", to: "/owners" },
  { label: "Services", to: "/services" },
  { label: "About", to: "/about" }
];

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="NestWise Properties home">
      <span className="brand-mark"><Icon name="brand" /></span>
      <span>NestWise <small>PROPERTIES</small></span>
    </Link>
  );
}

function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const { favorites } = useFavorites();
  const { comparison } = useComparison();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    setMenuOpen(false);
    if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, navigationType]);

  return (
    <div className="app-shell" onKeyDown={(event) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        document.getElementById("nav-toggle")?.focus();
      }
    }}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="topbar">
        <nav className="navbar container" aria-label="Main navigation">
          <Brand />
          <button
            id="nav-toggle"
            className={`menu-toggle ${menuOpen ? "is-open" : ""}`}
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-controls="main-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span /><span /><span />
          </button>

          <div id="main-navigation" className={`nav-links ${menuOpen ? "is-open" : ""}`}>
            <div className="nav-main">
              {links.map(({ label, to }) => <NavLink key={to} to={to}>{label}</NavLink>)}
            </div>
            <div className="nav-utilities">
              {comparison.length > 0 && (
                <NavLink className="nav-icon" to="/compare" aria-label={`Compare ${comparison.length} properties`}>
                  <Icon name="compare" /><span className="nav-icon-label">Compare</span>
                  <span className="nav-count" aria-hidden="true">{comparison.length}</span>
                </NavLink>
              )}
              <NavLink className="nav-icon" to="/favorites" aria-label={`Saved properties (${favorites.length})`}>
                <Icon name="heart" /><span className="nav-icon-label">Saved</span>
                {favorites.length > 0 && <span className="nav-count" aria-hidden="true">{favorites.length}</span>}
              </NavLink>
              {isAuthenticated ? (
                <>
                  <NavLink to={user.role === "admin" ? "/admin" : "/account"}>My account</NavLink>
                  <button className="nav-button" type="button" onClick={() => { logout(); setMenuOpen(false); }}>Sign out</button>
                </>
              ) : (
                <>
                  <NavLink to="/signin">Sign in</NavLink>
                  <NavLink className="button button-secondary nav-listing" to="/signup">Sign up</NavLink>
                </>
              )}
            </div>
          </div>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-main">
            <div><Brand /><p>Property search and real estate services.</p></div>
            <nav aria-label="Explore properties">
              <strong>Explore</strong>
              <Link to="/properties">All properties</Link>
              <Link to="/buy">Buy a home</Link>
              <Link to="/rent">Find a rental</Link>
              <Link to="/favorites">Saved properties</Link>
            </nav>
            <nav aria-label="Owner services">
              <strong>For owners</strong>
              <Link to="/owners">Owner dashboard</Link>
              <Link to="/post/sell">Sell a property</Link>
              <Link to="/post/rent">Rent out a property</Link>
              <Link to="/services">Our services</Link>
            </nav>
            <nav aria-label="About NestWise">
              <strong>NestWise</strong>
              <Link to="/about">About us</Link>
              <Link to="/contact">Contact an agent</Link>
              <Link to="/admin/signin">Admin sign in</Link>
            </nav>
          </div>
          <p className="footer-credit">NestWise Properties <span>Designed by Kamva Hanisi</span></p>
        </div>
      </footer>
    </div>
  );
}

export default Layout;
