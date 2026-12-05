import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "./api";
import { socket } from "./socket";

const EMPTY = { unreadMessages: 0, pendingRequests: 0, tradesToAnswer: 0 };

// Ask every open badge to reload (e.g. after reading a chat).
export const refreshNotifications = () => window.dispatchEvent(new Event("notifications:refresh"));

// Badge numbers for the navbar. Reloads on page change, on real-time events and every 20 s.
export function useNotifications(enabled) {
  const [counts, setCounts] = useState(EMPTY);
  const location = useLocation();

  const load = useCallback(() => {
    if (!enabled) return;
    api.get("/users/notifications").then(({ data }) => setCounts(data)).catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return setCounts(EMPTY);
    load();
  }, [enabled, load, location.pathname]);

  useEffect(() => {
    if (!enabled) return undefined;
    const t = setInterval(load, 20000);
    const events = ["newMessage", "newServiceRequest", "tradeUpdated"];
    events.forEach((e) => socket.on(e, load));
    window.addEventListener("notifications:refresh", load);
    return () => {
      clearInterval(t);
      events.forEach((e) => socket.off(e, load));
      window.removeEventListener("notifications:refresh", load);
    };
  }, [enabled, load]);

  return counts;
}
