import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import Compare from "./pages/Compare.jsx";
import Favorites from "./pages/Favorites.jsx";
import Home from "./pages/Home.jsx";
import NotFound from "./pages/NotFound.jsx";
import Account from "./pages/Account.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminListings from "./pages/AdminListings.jsx";
import AdminSettings from "./pages/AdminSettings.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Buy from "./pages/Buy.jsx";
import BuyApartments from "./pages/BuyApartments.jsx";
import BuyHouses from "./pages/BuyHouses.jsx";
import OwnerPost from "./pages/OwnerPost.jsx";
import OwnerDashboard from "./pages/OwnerDashboard.jsx";
import InviteSignupPage from "./pages/InviteSignupPage.jsx";
import Owners from "./pages/Owners.jsx";
import PasswordRecovery from "./pages/PasswordRecovery.jsx";
import EmailVerification from "./pages/EmailVerification.jsx";
import Privacy from "./pages/Privacy.jsx";
import Properties from "./pages/Properties.jsx";
import PropertyDetails from "./pages/PropertyDetails.jsx";
import Rent from "./pages/Rent.jsx";
import RentApartments from "./pages/RentApartments.jsx";
import RentHouses from "./pages/RentHouses.jsx";
import RequestDetails from "./pages/RequestDetails.jsx";
import Settings from "./pages/Settings.jsx";
import Services from "./pages/Services.jsx";

function RequireRole({ role }) {
  const { isAuthenticated, user } = useAuth();
  const { pathname, search } = useLocation();

  if (isAuthenticated && user.role === role) return <Outlet />;

  return <Navigate to={`/${role}/signin`} state={{ next: pathname + search }} replace />;
}

function App() {
  return (
    <Routes>
      <Route element={<RequireRole role="admin" />}>
        <Route path="admin" element={<AdminDashboard />} />
        <Route path="admin/listings" element={<AdminListings />} />
        <Route path="admin/settings" element={<AdminSettings />} />
      </Route>
      <Route element={<RequireRole role="owner" />}>
        <Route path="owner" element={<OwnerDashboard key="owner-dashboard" />} />
        <Route path="owner/settings" element={<OwnerDashboard key="owner-settings" settingsPage />} />
      </Route>
      <Route element={<Layout managementAuth />}>
        <Route path="admin/signin" element={<AuthPage key="admin-signin" area="admin" mode="signin" />} />
        <Route path="admin/signup" element={<InviteSignupPage />} />
        <Route path="owner/signin" element={<AuthPage key="owner-signin" area="owner" mode="signin" />} />
        <Route path="owner/signup" element={<AuthPage key="owner-signup" area="owner" mode="signup" />} />
        <Route path="owner/setup" element={<Navigate to="/owner/signup" replace />} />
        <Route path="forgot-password" element={<PasswordRecovery key="forgot-password" />} />
        <Route path="reset-password" element={<PasswordRecovery key="reset-password" reset />} />
        <Route path="verify-email" element={<EmailVerification key="verify-email" confirm />} />
        <Route path="verify-email/request" element={<EmailVerification key="request-verification" />} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="properties" element={<Properties />} />
        <Route path="properties/:id" element={<PropertyDetails />} />
        <Route path="request/:id" element={<RequestDetails />} />
        <Route path="buy" element={<Buy />} />
        <Route path="buy/houses" element={<BuyHouses />} />
        <Route path="buy/apartments" element={<BuyApartments />} />
        <Route path="rent" element={<Rent />} />
        <Route path="rent/houses" element={<RentHouses />} />
        <Route path="rent/apartments" element={<RentApartments />} />
        <Route path="submissions" element={<Owners />} />
        <Route path="owners" element={<Navigate to="/submissions" replace />} />
        <Route path="post/sell" element={<OwnerPost key="sell" goal="sell" />} />
        <Route path="post/rent" element={<OwnerPost key="rent-out" goal="rent-out" />} />
        <Route path="services" element={<Services />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="favorites" element={<Favorites />} />
        <Route path="compare" element={<Compare />} />
        <Route path="account" element={<Account />} />
        <Route path="settings" element={<Settings />} />
        <Route path="signin" element={<AuthPage key="signin" mode="signin" />} />
        <Route path="signup" element={<AuthPage key="signup" mode="signup" />} />
        <Route path="owners/signin" element={<Navigate to="/signin" state={{ next: "/submissions" }} replace />} />
        <Route path="owners/signup" element={<Navigate to="/signup" state={{ next: "/submissions" }} replace />} />
        <Route path="home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default App;
