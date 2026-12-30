import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

/**
 * Auth state for the app: { status, user, role, can(permission), refresh, signOut, demoSignIn }.
 * In demo mode `user` is one of the five demo accounts; in live mode it comes from Supabase (or the
 * owner password break-glass).
 */
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}

/** Same context, but returns null outside <AuthProvider> (used by reusable storefront components). */
export function useAuthOptional() {
  return useContext(AuthContext);
}
