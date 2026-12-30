import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./AuthContext.js";
import { api } from "../services/api.js";
import { runtime } from "../services/runtime.js";
import { can } from "../lib/rbac.js";
import { signOutSupabase, onSupabaseAuthChange, supabaseConfigured } from "../services/supabaseAuth.js";

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ status: "loading", user: null, auth: null });

  const refresh = useCallback(
    () =>
      api.auth
        .me()
        .then((me) => setState({ status: "ready", user: me.authenticated ? me.user : null, auth: me.auth ?? null }))
        .catch(() => setState({ status: "ready", user: null, auth: null })),
    [],
  );

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    const apply = (me) => {
      if (active) setState({ status: "ready", user: me.authenticated ? me.user : null, auth: me.auth ?? null });
    };
    api.auth.me().then(apply, () => { if (active) setState({ status: "ready", user: null, auth: null }); });
    onSupabaseAuthChange(() => api.auth.me().then(apply).catch(() => {}))
      .then((off) => { unsubscribe = off || (() => {}); })
      .catch(() => {});
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (supabaseConfigured()) await signOutSupabase();
    if (runtime.isDemo()) await api.auth.demoSignOut().catch(() => {});
    else await api.merchant.logout().catch(() => {});
    setState((s) => ({ ...s, user: null }));
  }, []);

  const demoSignIn = useCallback(async (role) => {
    const result = await api.auth.demoSignIn(role);
    setState((s) => ({ ...s, status: "ready", user: result.user }));
    return result.user;
  }, []);

  const value = useMemo(() => {
    const role = state.user?.role ?? null;
    return {
      ...state,
      role,
      can: (permission) => Boolean(role && can(role, permission, state.user)),
      refresh,
      signOut,
      demoSignIn,
      supabaseReady: supabaseConfigured(),
    };
  }, [state, refresh, signOut, demoSignIn]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
