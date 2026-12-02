import ProviderWorkspace from "../components/ProviderWorkspace";

export default function DriverDashboard() {
  return <ProviderWorkspace title="Driver" propertyEndpoint="/driver/vehicles" driver
    pages={["Vehicles", "Available Requests", "My Bids", "Assigned Trips"]} />;
}
