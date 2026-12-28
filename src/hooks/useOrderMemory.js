import { useEffect, useState } from "react";
import { LAST_ORDER_EVENT, LOYALTY_EVENT, loadLastOrder, loadLoyalty } from "../lib/orderHistory.js";

/** Last order snapshot for this device, refreshed when a new invoice is created or storage changes in another tab. */
export function useLastOrder() {
  const [lastOrder, setLastOrder] = useState(loadLastOrder);
  useEffect(() => {
    const refresh = () => setLastOrder(loadLastOrder());
    window.addEventListener(LAST_ORDER_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(LAST_ORDER_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return lastOrder;
}

/** Lifetime spend credited from paid receipts on this device (local until customer accounts exist). */
export function useLoyaltySpend() {
  const [spend, setSpend] = useState(() => loadLoyalty().spend);
  useEffect(() => {
    const refresh = () => setSpend(loadLoyalty().spend);
    window.addEventListener(LOYALTY_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(LOYALTY_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return spend;
}
