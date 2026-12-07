import { useEffect } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";

function NotFound() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Page not found | NestWise Properties";
    return () => { document.title = previousTitle; };
  }, []);

  return (
    <section className="container not-found-page" aria-labelledby="not-found-title">
      <div className="not-found-content">
        <p className="not-found-code">404</p>
        <h1 id="not-found-title">We couldn’t find that page.</h1>
        <p className="not-found-description">The page may have moved, or the link may be out of date.</p>
        <div className="not-found-actions">
          <Link className="button button-secondary" to="/properties">
            Browse properties <Icon name="arrow" />
          </Link>
          <Link className="button button-ghost" to="/">
            Back to home
          </Link>
        </div>
      </div>
      <div className="not-found-photo">
        <img src="/images/banner.png" width="1440" height="900" alt="" />
      </div>
    </section>
  );
}

export default NotFound;
