import ProviderWorkspace from "../components/ProviderWorkspace";

export default function RestaurantOwnerDashboard() {
  return <ProviderWorkspace title="Restaurant owner" propertyEndpoint="/provider/restaurants/"
    pages={["Restaurants", "Menu Management", "Opening Hours", "Reservations"]} />;
}
