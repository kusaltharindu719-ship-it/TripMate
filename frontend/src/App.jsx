import { BrowserRouter, Route, Routes } from "react-router-dom";
import RequireRole from "./auth/RequireRole";
import { useRestoreSession } from "./auth/session";
import { EmailAction, EmailCallback } from "./pages/EmailAuth";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import TravelerProfile from "./pages/TravelerProfile";
import TravelerDashboard from "./pages/TravelerDashboard";
import CreateTrip from "./pages/CreateTrip";
import TripDetails from "./pages/TripDetails";
import TripPreferences from "./pages/TripPreferences";
import TripDestinations from "./pages/TripDestinations";
import AccommodationDetails from "./pages/AccommodationDetails";
import TripAccommodations from "./pages/TripAccommodations";
import TripRestaurants from "./pages/TripRestaurants";
import TripTransport from "./pages/TripTransport";
import TripCart from "./pages/TripCart";
import TravelerBookings from "./pages/TravelerBookings";
import TravelerNotifications from "./pages/TravelerNotifications";
import AccommodationOwnerDashboard from "./pages/AccommodationOwnerDashboard";
import RestaurantOwnerDashboard from "./pages/RestaurantOwnerDashboard";
import DriverDashboard from "./pages/DriverDashboard";
import AdminDashboard from "./pages/AdminDashboard";

export default function App() {
  useRestoreSession();
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home/>}/>
        <Route path="/login" element={<Login/>}/>
        <Route path="/register" element={<Register/>}/>
        <Route path="/auth/resend" element={<EmailAction/>}/>
        <Route path="/auth/verify" element={<EmailCallback/>}/>
        <Route path="/auth/forgot" element={<EmailAction key="forgot" recovery/>}/>
        <Route path="/auth/reset" element={<EmailCallback key="reset" recovery/>}/>
        <Route element={<RequireRole role="traveler"/>}>
          <Route path="/traveler" element={<TravelerDashboard/>}/>
          <Route path="/traveler/create-trip" element={<CreateTrip/>}/>
          <Route path="/traveler/profile" element={<TravelerProfile/>}/>
          <Route path="/traveler/bookings" element={<TravelerBookings/>}/>
          <Route path="/traveler/notifications" element={<TravelerNotifications/>}/>
          <Route path="/traveler/trips/:tripId" element={<TripDetails/>}/>
          <Route path="/traveler/trips/:tripId/preferences" element={<TripPreferences/>}/>
          <Route path="/traveler/trips/:tripId/destinations" element={<TripDestinations/>}/>
          <Route path="/traveler/trips/:tripId/accommodations/:accommodationId" element={<AccommodationDetails/>}/>
          <Route path="/traveler/trips/:tripId/accommodations" element={<TripAccommodations/>}/>
          <Route path="/traveler/trips/:tripId/restaurants" element={<TripRestaurants/>}/>
          <Route path="/traveler/trips/:tripId/transport" element={<TripTransport/>}/>
          <Route path="/traveler/trips/:tripId/cart" element={<TripCart/>}/>
        </Route>
        <Route element={<RequireRole role="restaurant_owner"/>}>
          <Route path="/restaurant-owner" element={<RestaurantOwnerDashboard/>}/>
        </Route>
        <Route element={<RequireRole role="accommodation_owner"/>}>
          <Route path="/accommodation-owner" element={<AccommodationOwnerDashboard/>}/>
        </Route>
        <Route element={<RequireRole role="driver"/>}>
          <Route path="/driver" element={<DriverDashboard/>}/>
        </Route>
        <Route element={<RequireRole role="admin"/>}>
          <Route path="/admin" element={<AdminDashboard/>}/>
        </Route>
        <Route path="*" element={<Home/>}/>
      </Routes>
    </BrowserRouter>
  );
}
