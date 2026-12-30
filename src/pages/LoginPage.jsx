import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SITE } from "../config/site.js";
import { useAuth } from "../context/AuthContext.js";
import { usePageHead } from "../hooks/usePageHead.js";
import LoginPanel from "../components/auth/LoginPanel.jsx";
import { isInternalRole } from "../lib/rbac.js";

/** /login — customers with a code, team members with Google, demo roles when nothing is connected. */
export default function LoginPage() {
  const { status, user } = useAuth();
  const navigate = useNavigate();
  usePageHead({ title: `Sign in · ${SITE.name}`, description: "Sign in to your Jay's Bistro account.", path: "/login", robots: "noindex, nofollow" });

  useEffect(() => {
    if (status !== "ready" || !user) return;
    navigate(isInternalRole(user.role) ? "/merchant" : "/", { replace: true });
  }, [status, user, navigate]);

  return (
    <LoginPanel
      redirect="/"
      onSignedIn={(user) => navigate(isInternalRole(user?.role) ? "/merchant" : "/", { replace: true })}
    />
  );
}
