import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listingStateLabels } from "../../shared/propertyWorkflow.js";
import { getOwnerPosts } from "../services/api.js";

const rand = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeZone: "Africa/Johannesburg" });
const publicStates = ["published", "sold", "let"];

export default function OwnerSubmissions({ limit }) {
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getOwnerPosts(controller.signal).then(({ posts }) => setPosts(posts)).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, []);

  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!posts) return <p className="status" role="status">Loading your submissions…</p>;
  if (!posts.length) return <p className="status">You haven’t submitted a property yet.</p>;

  return (
    <ul className="owner-submissions">
      {posts.slice(0, limit ?? posts.length).map((post) => (
        <li key={post.id}>
          <div className="owner-submission-heading">
            <div>
              <strong>{post.title}</strong>
              <p>{post.location} · {post.propertyType}</p>
            </div>
            <span className="listing-badge">
              {listingStateLabels[post.listing?.state] || post.status}
            </span>
          </div>
          <p>{post.listingGoal === "rent-out" ? "Rent out" : "Sell"} · {rand.format(post.expectedPrice)}{post.listingGoal === "rent-out" ? " / month" : ""}</p>
          {post.createdAt && <p>Submitted {date.format(new Date(post.createdAt))}</p>}
          {post.reviewNote && (
            <div className="owner-feedback">
              <strong>Agent feedback</strong>
              <p>{post.reviewNote}</p>
              {post.reviewedAt && <small>Updated {date.format(new Date(post.reviewedAt))}</small>}
            </div>
          )}
          {publicStates.includes(post.listing?.state) && <Link className="text-link" to={`/properties/${post.listing.id}`}>View listing</Link>}
        </li>
      ))}
    </ul>
  );
}
