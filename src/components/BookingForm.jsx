import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function BookingForm({ property }) {
  const { isAuthenticated } = useAuth();
  const next = `/properties/${property.id}`;

  if (!isAuthenticated) {
    return (
      <div className="auth-required">
        <p>Sign in or create an account to request a viewing or start an application.</p>
        <div className="auth-actions">
          <Link className="button button-primary" to="/signin" state={{ next }}>Sign in</Link>
          <Link className="button button-ghost" to="/signup" state={{ next }}>Create account</Link>
        </div>
      </div>
    );
  }

  const rental = property.status === "For Rent";
  return (
    <div className="auth-actions">
      <Link className="button button-secondary" to={`/request/${property.id}?action=viewing`}>Choose a viewing time</Link>
      <Link className="button button-ghost" to={`/request/${property.id}?action=${rental ? "rent" : "buy"}`}>
        {rental ? "Apply to rent" : "Request to buy"}
      </Link>
    </div>
  );
}

export default BookingForm;
