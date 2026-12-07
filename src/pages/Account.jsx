import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import SectionHeader from "../components/SectionHeader.jsx";
import ViewingProposal from "../components/ViewingProposal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getBookings, getOwnerPosts } from "../services/api.js";
import { formatViewingSlot } from "../services/viewingDates.js";

const timeAgo = (value) => {
  if (!value) return "Never";

  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));

  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  return `${Math.floor(hours / 24)} day ago`;
};

const statusClass = (status = "") =>
  ["Approved", "Viewing scheduled", "Completed"].includes(status)
    ? "approved"
    : status.toLowerCase().includes("declined")
      ? "declined"
      : "pending";

const marketLabel = {
  buy: "Buying",
  rent: "Renting",
  both: "Buying and renting"
};

function Account() {
  const { isAuthenticated, user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [ownerPosts, setOwnerPosts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return;

    getBookings()
      .then((data) => setBookings(data.bookings))
      .catch((apiError) => setError(apiError.message));
    getOwnerPosts()
      .then((data) => setOwnerPosts(data.posts))
      .catch((apiError) => setError(apiError.message));
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return <Navigate to="/signin" replace />;
  }

  return (
    <section className="section container page-section">
      <SectionHeader
        eyebrow="My Account"
        title={`Welcome, ${user.name}`}
        text="Manage your client requests for buying, renting, and property viewings."
      />

      <div className="account-grid">
        <div className="detail-panel">
          <h2>Profile</h2>
          <div className="profile-summary">
            <div>
              <span>Full Name</span>
              <strong>{user.name}</strong>
            </div>
            <div>
              <span>Email</span>
              <strong>{user.email}</strong>
            </div>
            <div>
              <span>Phone</span>
              <strong>{user.phone || "Not added"}</strong>
            </div>
            <div>
              <span>Preferred Market</span>
              <strong>{marketLabel[user.preferences?.preferredMarket] || "Buying"}</strong>
            </div>
            <div>
              <span>Preferred Province</span>
              <strong>{user.preferences?.preferredProvince || "Any province"}</strong>
            </div>
            <div>
              <span>Updates</span>
              <strong>
                {[
                  user.preferences?.emailUpdates ? "Email" : "",
                  user.preferences?.smsUpdates ? "SMS" : ""
                ]
                  .filter(Boolean)
                  .join(" and ") || "Off"}
              </strong>
            </div>
            <div>
              <span>Last Seen</span>
              <strong>{timeAgo(user.lastSeenAt)}</strong>
            </div>
          </div>
          <div className="auth-actions">
            <Link className="button button-primary" to="/buy">
              Buy House
            </Link>
            <Link className="button button-ghost" to="/rent">
              Rent House
            </Link>
            <Link className="button button-secondary" to="/settings">
              Settings
            </Link>
            <Link className="button button-primary" to="/post/sell">
              Sell My Property
            </Link>
            <Link className="button button-ghost" to="/post/rent">
              Rent Out My Property
            </Link>
          </div>
        </div>

        <div className="detail-panel">
          <h2>My Requests</h2>
          {error && <p className="alert alert-error">{error}</p>}
          {!bookings.length ? (
            <p className="status">You have not sent any booking requests yet.</p>
          ) : (
            <div className="booking-list">
              {bookings.map((booking) => (
                <article key={booking.id}>
                  <strong>{booking.property?.title || "Property"}</strong>
                  <span>{booking.action}</span>
                  <p className={`request-status ${statusClass(booking.status)}`}>
                    {booking.status}
                  </p>
                  <p>{booking.viewingDate ? `Preferred date: ${booking.viewingDate}${booking.viewing?.preferredTime ? ` at ${booking.viewing.preferredTime} (SAST)` : ""}` : "No date selected"}</p>
                  {booking.viewing?.slot && <p>{booking.status === "Alternative proposed" ? "Proposed viewing" : "Viewing"}: {formatViewingSlot(booking.viewing.slot)}</p>}
                  {booking.viewing?.note && <p>{booking.viewing.note}</p>}
                  {booking.status === "Alternative proposed" && (
                    <ViewingProposal booking={booking} key={booking.viewing?.revision} onUpdated={(updated) => {
                      setBookings((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
                    }} />
                  )}
                  {booking.personalDetails?.phone && <p>Phone: {booking.personalDetails.phone}</p>}
                  <p>Submitted: {timeAgo(booking.createdAt)}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="detail-panel">
          <h2>My Property Posts</h2>
          {!ownerPosts.length ? (
            <p className="status">You have not posted a property for NestWise yet.</p>
          ) : (
            <div className="booking-list">
              {ownerPosts.map((post) => (
                <article key={post.id}>
                  <strong>{post.title}</strong>
                  <span>{post.listingGoal === "rent-out" ? "Rent out" : "Sell"}</span>
                  <p>{post.listing ? `Listing status: ${post.listing.state}` : post.status}</p>
                  {post.listing?.state === "published" && <Link className="text-link" to={`/properties/${post.listing.id}`}>View listing</Link>}
                  <p>{post.location}</p>
                  <p>Expected: {post.expectedPrice}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default Account;
