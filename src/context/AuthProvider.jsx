import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./AuthContext.js";
import { api } from "../services/api.js";
import { runtime } from "../services/runtime.js";
import { can } from "../lib/rbac.js";
import { signOutSupabase, onSupabaseAuthChange, supabaseConfigured } from "../services/supabaseAuth.js";

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ status: "loading", user: null, profile: null, auth: null });

  const refresh = useCallback(
    () =>
      api.auth
        .me()
        .then((me) => {
          setState({ status: "ready", user: me.authenticated ? me.user : null, profile: me.profile ?? null, auth: me.auth ?? null });
          return me;
        })
        .catch(() => {
          setState({ status: "ready", user: null, profile: null, auth: null });
          return { authenticated: false };
        }),
    [],
  );

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    const apply = (me) => {
      if (active) setState({ status: "ready", user: me.authenticated ? me.user : null, profile: me.profile ?? null, auth: me.auth ?? null });
    };
    api.auth.me().then(apply, () => { if (active) setState({ status: "ready", user: null, profile: null, auth: null }); });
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
    setState((s) => ({ ...s, user: null, profile: null }));
  }, []);

  const demoSignIn = useCallback(async (role) => {
    const result = await api.auth.demoSignIn(role);
    const me = await api.auth.me().catch(() => result);
    const user = me?.user ?? result.user;
    setState((s) => ({ ...s, status: "ready", user, profile: me?.profile ?? null }));
    return user;
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const result = await api.account.update(patch);
    setState((s) => ({ ...s, profile: result.profile ?? s.profile, user: result.user ?? s.user }));
    return result.profile;
  }, []);

  const value = useMemo(() => {
    const role = state.user?.role ?? null;
    return {
      ...state,
      role,
      can: (permission) => Boolean(role && can(role, permission, state.user)),
      refresh,
      updateProfile,
      signOut,
      demoSignIn,
      supabaseReady: supabaseConfigured(),
    };
  }, [state, refresh, updateProfile, signOut, demoSignIn]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
