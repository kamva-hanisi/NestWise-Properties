import { Link, useLocation } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import OwnerSubmissions from "../components/OwnerSubmissions.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Owners() {
  const { isAuthenticated, user } = useAuth();
  const { state } = useLocation();

  return (
    <section className="section container page-section owner-page">
      <div className="owner-hero">
        <div className="owner-hero-copy">
          <h1>Sell or rent out your property</h1>
          <p>Send your property details to a NestWise agent. Track the review, read feedback, and find your listing once it’s published.</p>
          <div className="auth-actions">
            <Link className="button button-secondary" to="/post/sell">Sell a property <Icon name="arrow" /></Link>
            <Link className="button button-ghost" to="/post/rent">Rent out a property</Link>
          </div>
        </div>
      </div>

      <section className="detail-panel owner-tracker" aria-labelledby="owner-tracker-title">
        <div className="feature-heading">
          <h2 id="owner-tracker-title">Your submissions</h2>
          {isAuthenticated && <Link className="text-link" to="/account">My account <Icon name="arrow" /></Link>}
        </div>
        {state?.submitted && isAuthenticated && <p className="alert alert-success" role="status">Your property was sent to NestWise for review.</p>}
        {isAuthenticated ? (
          <OwnerSubmissions key={user.id} />
        ) : (
          <>
            <p>Sign in to check the status of your properties and read updates from your agent.</p>
            <div className="auth-actions">
              <Link className="button button-secondary" to="/signin" state={{ next: "/submissions" }}>Sign in</Link>
              <Link className="button button-ghost" to="/signup" state={{ next: "/submissions" }}>Create account</Link>
            </div>
          </>
        )}
      </section>
    </section>
  );
}
