import { runtime } from "./runtime.js";
import { getAccessToken } from "./supabaseAuth.js";

/** Thin fetch wrapper for our own /api. Errors carry `status` and the server's JSON in `data`. */
async function request(path, { method = "GET", body, portal = false, signal } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (portal) headers["X-Requested-With"] = "jb-portal"; // CSRF defence for merchant calls
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: "same-origin", signal });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw Object.assign(new Error("Couldn't reach the server. Check your connection and try again."), { status: 0, cause: err });
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) throw Object.assign(new Error(data?.error || "Something went wrong. Please try again."), { status: res.status, data });
  return data;
}

// The demo backend is a lazy chunk: live customers never download it.
const loadDemo = () => import("../demo/demoApi.js").then((m) => m.demoApi);

/** Real API unless the platform is in demo mode (no storage connected); then the browser-local demo backend answers. */
const demoNow = async () => {
  await runtime.whenReady();
  return runtime.isDemo();
};

const demo = async () => ((await demoNow()) ? loadDemo() : null);

export const api = {
  async menu(signal) {
    try {
      const data = await request("/api/menu", { signal });
      runtime.setCapabilities(data.capabilities ?? { storage: true, payments: "live", email: false, orderStatus: false });
      return data;
    } catch (e) {
      // Only a missing API (404, e.g. static hosting) means "demo"; transient errors must never flip live customers into demo.
      if (e.status === 404) runtime.setCapabilities({ storage: false, payments: "demo", email: false, orderStatus: false });
      throw e;
    }
  },

  async subscribeNewsletter({ email, name, source }) {
    const d = await demo();
    if (d) return { subscribed: false, skipped: true, reason: "demo" };
    return request("/api/checkout", { method: "POST", body: { action: "newsletter_subscribe", email, name, source } });
  },
  async checkout(payload) {
    const d = await demo();
    return d ? d.checkout(payload) : request("/api/checkout", { method: "POST", body: payload });
  },
  async invoice(id, reference, mock) {
    if (id.startsWith("demo")) return (await loadDemo()).invoice(id);
    const d = await demo();
    if (d) return d.invoice(id);
    const q = new URLSearchParams();
    if (reference) q.set("reference", reference);
    if (mock) q.set("mock", mock);
    return request(`/api/invoice/${encodeURIComponent(id)}${q.size ? `?${q}` : ""}`);
  },
  async payInvoice(id, body) {
    if (id.startsWith("demo")) return (await loadDemo()).payInvoice(id, body);
    const d = await demo();
    if (d) return d.payInvoice(id, body);
    return request(`/api/invoice/${encodeURIComponent(id)}`, { method: "POST", body: { action: "pay", ...body } });
  },

  auth: {
    /** Who is signed in, and which auth/data backends are connected. */
    async setup() {
      return request("/api/me?setup=1");
    },
    async claimOwner() {
      const d = await demo();
      if (d) return { claimed: false };
      return request("/api/me", { method: "POST", body: { action: "claim_owner" }, portal: true });
    },
    async me() {
      await runtime.whenReady();
      if (runtime.isDemo()) return (await loadDemo()).auth.me();
      try {
        return await request("/api/me");
      } catch (e) {
        if (e.status === 404) {
          runtime.setDemo(true);
          return (await loadDemo()).auth.me();
        }
        throw e;
      }
    },
    /** Demo-only role switch (also works before any provider is connected). */
    async demoSignIn(role) {
      return (await loadDemo()).auth.demoSignIn(role);
    },
    async demoSignOut() {
      return (await loadDemo()).auth.signOut();
    },
  },

  account: {
    async update(patch) {
      const d = await demo();
      return d ? d.account.update(patch) : request("/api/me", { method: "PATCH", body: patch, portal: true });
    },
    async orders() {
      const d = await demo();
      return d ? d.account.orders() : request("/api/me?orders=1", { portal: true });
    },
  },

  shopping: {
    async list() {
      const d = await demo();
      return d ? d.shopping.list() : request("/api/merchant/shopping", { portal: true });
    },
    async create(input) {
      const d = await demo();
      return d ? d.shopping.create(input) : request("/api/merchant/shopping", { method: "POST", body: input, portal: true });
    },
    async update(body) {
      const d = await demo();
      return d ? d.shopping.update(body) : request("/api/merchant/shopping", { method: "PATCH", body, portal: true });
    },
  },

  staff: {
    async myProfile() {
      const d = await demo();
      return d ? d.staff.myProfile() : request("/api/me?staff=1", { portal: true });
    },
    async team() {
      const d = await demo();
      return d ? d.staff.team() : request("/api/me?team=1", { portal: true });
    },
    async publicProfile(id) {
      const d = await demo();
      return d ? d.staff.publicProfile(id) : request(`/api/me?staff_public=${encodeURIComponent(id)}`);
    },
    async create(input) {
      const d = await demo();
      return d ? d.staff.create(input) : request("/api/me?team=1", { method: "POST", body: { action: "create", ...input }, portal: true });
    },
    async update(input) {
      const d = await demo();
      return d ? d.staff.update(input) : request("/api/me?team=1", { method: "POST", body: { action: "update", ...input }, portal: true });
    },
    async close(id) {
      const d = await demo();
      return d ? d.staff.close(id) : request("/api/me?team=1", { method: "POST", body: { action: "close", staffId: id }, portal: true });
    },
    async reopen(id) {
      const d = await demo();
      return d ? d.staff.reopen(id) : request("/api/me?team=1", { method: "POST", body: { action: "reopen", staffId: id }, portal: true });
    },
    async fine(input) {
      const d = await demo();
      return d ? d.staff.fine(input) : request("/api/me?team=1", { method: "POST", body: { action: "fine", ...input }, portal: true });
    },
    async review(id) {
      const d = await demo();
      return d ? d.staff.review(id) : request("/api/me?team=1", { method: "POST", body: { action: "review", id }, portal: true });
    },
    async setSelfPhoto(photo) {
      const d = await demo();
      return d ? d.staff.setSelfPhoto(photo) : request("/api/me?team=1", { method: "POST", body: { action: "self_photo", photo }, portal: true });
    },
    async submitFeedback(input) {
      const d = await demo();
      return d ? d.feedback.submit(input) : request("/api/checkout", { method: "POST", body: { action: "staff_feedback", ...input } });
    },
  },

  merchant: {
    async session() {
      try {
        const real = await request("/api/merchant/auth", { portal: true });
        runtime.setDemo(real.mode === "demo");
        return real.mode === "demo" ? (await loadDemo()).merchant.session() : real;
      } catch (e) {
        if (e.status === 404) {
          runtime.setDemo(true);
          return (await loadDemo()).merchant.session();
        }
        throw e;
      }
    },
    async login(password) {
      const d = await demo();
      return d ? d.merchant.login(password) : request("/api/merchant/auth", { method: "POST", body: { password }, portal: true });
    },
    async logout() {
      const d = await demo();
      return d ? d.merchant.logout() : request("/api/merchant/auth", { method: "DELETE", portal: true });
    },
    async changePassword(currentPassword, newPassword) {
      const d = await demo();
      return d ? d.merchant.changePassword(currentPassword, newPassword) : request("/api/merchant/auth", { method: "PUT", body: { currentPassword, newPassword }, portal: true });
    },
    async getMenu() {
      const d = await demo();
      return d ? d.merchant.getMenu() : request("/api/merchant/menu", { portal: true });
    },
    async saveMenu(doc, baseVersion) {
      const d = await demo();
      const saved = d ? await d.merchant.saveMenu(doc, baseVersion) : await request("/api/merchant/menu", { method: "PUT", body: { doc, baseVersion }, portal: true });
      if (typeof window !== "undefined") window.dispatchEvent(new Event("jb:menu-published")); // storefront refreshes without a reload
      return saved;
    },
    async uploadImage(dataUrl) {
      const d = await demo();
      return d ? d.merchant.uploadImage(dataUrl) : request("/api/merchant/image", { method: "POST", body: { dataUrl }, portal: true });
    },
    async setSoldOut(id, isAvailable) {
      const d = await demo();
      return d ? d.merchant.setSoldOut(id, isAvailable) : request("/api/merchant/menu", { method: "PATCH", body: { id, isAvailable }, portal: true });
    },
    notifications: {
      async list() {
        const d = await demo();
        return d ? d.notifications.list() : request("/api/merchant/notifications", { portal: true });
      },
      async markRead(id) {
        const d = await demo();
        return d ? d.notifications.markRead(id) : request("/api/merchant/notifications", { method: "PATCH", body: id ? { id } : { all: true }, portal: true });
      },
    },
    async orders(days, includeTest = false) {
      const d = await demo();
      return d ? d.merchant.orders(days) : request(`/api/merchant/orders?days=${days}${includeTest ? "&includeTest=1" : ""}`, { portal: true });
    },
    /** Kitchen workflow. Real endpoint arrives with the integration; the console only shows it when `capabilities.orderStatus` is true or in demo. */
    async setOrderStatus(id, status) {
      const d = await demo();
      if (d) return d.merchant.setOrderStatus(id, status);
      throw Object.assign(new Error("Order tracking isn't connected yet."), { status: 501 });
    },
    async getNotifications() {
      const d = await demo();
      if (d) return d.merchant.getNotifications();
      throw Object.assign(new Error("Alerts aren't connected yet."), { status: 501 });
    },
    async saveNotifications(config) {
      const d = await demo();
      if (d) return d.merchant.saveNotifications(config);
      throw Object.assign(new Error("Alerts aren't connected yet."), { status: 501 });
    },
    async sendTestAlert() {
      const d = await demo();
      if (d) return d.merchant.sendTestAlert();
      throw Object.assign(new Error("Alerts aren't connected yet."), { status: 501 });
    },
    async resetDemo() {
      const d = await demo();
      return d ? d.merchant.reset() : null;
    },
  },
};
