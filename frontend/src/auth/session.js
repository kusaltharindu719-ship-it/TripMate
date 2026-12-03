import { useEffect, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { getSession, logoutUser, restoreSession, subscribeSession } from "../services/api";

export const roleHomes = Object.freeze({
  traveler: "/traveler",
  accommodation_owner: "/accommodation-owner",
  restaurant_owner: "/restaurant-owner",
  driver: "/driver",
  admin: "/admin",
});

export function useSession() {
  return useSyncExternalStore(subscribeSession, getSession);
}

export function useLogout() {
  const navigate = useNavigate();
  return async () => {
    try {
      await logoutUser();
      navigate("/login", { replace: true });
    } catch {
      navigate("/login", { replace: true, state: {
        message: "The server did not confirm sign-out. Try again if the session returns.",
      } });
    }
  };
}

export function useRestoreSession() {
  useEffect(() => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    restoreSession().catch(() => {});
  }, []);
}
