import { useEffect } from "react";
import { applyPageHead } from "../lib/head.js";

/** Sets the document title, robots and theme-color for console / invoice / demo-payment pages. */
export function usePageHead(head) {
  const key = JSON.stringify(head);

  useEffect(() => {
    applyPageHead(JSON.parse(key));
  }, [key]);
}
