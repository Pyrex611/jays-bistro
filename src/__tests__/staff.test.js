import { describe, expect, it } from "vitest";
import {
  OUTSTATIONS, validateStaffCreate, validateStaffPatch, validateFine, validateFeedback,
  salarySummary, staffForActor, publicStaff, feedbackPath, feedbackUrl,
} from "../lib/staff.js";

describe("staff roster rules", () => {
  it("starts the outstation list with OLD SCHOOL and TIGER BAR", () => {
    expect(OUTSTATIONS).toEqual(["OLD SCHOOL", "TIGER BAR"]);
  });

  it("validates a new staff account and normalises email/outstation", () => {
    const ok = validateStaffCreate({ name: "Bala Musa", email: "Bala@Example.com", salary: "90000", outstation: "TIGER BAR", duties: "Grill" });
    expect(ok.ok).toBe(true);
    expect(ok.value).toMatchObject({ name: "Bala Musa", email: "bala@example.com", role: "staff", salary: 90000, outstation: "TIGER BAR" });
    expect(validateStaffCreate({ name: "B", email: "nope", salary: -1 }).ok).toBe(false);
    const bad = validateStaffCreate({ name: "Ok Name", email: "a@b.co", salary: 1000, outstation: "MOON" });
    expect(bad.ok).toBe(false);
    expect(bad.errors.outstation).toBeTruthy();
  });

  it("validates partial patches and fines", () => {
    expect(validateStaffPatch({ salary: 75000, duties: "Counter" })).toEqual({ ok: true, patch: { salary: 75000, duties: "Counter" } });
    expect(validateStaffPatch({ role: "jay" }).ok).toBe(false);
    expect(validateFine({ amount: 2000, reason: "Late resumption" }).ok).toBe(true);
    expect(validateFine({ amount: 0, reason: "" }).ok).toBe(false);
  });

  it("requires a star rating for ratings and a message for complaints", () => {
    expect(validateFeedback({ staffId: "s1", kind: "rating", rating: 5 }).ok).toBe(true);
    expect(validateFeedback({ staffId: "s1", kind: "rating", rating: 0 }).ok).toBe(false);
    expect(validateFeedback({ staffId: "s1", kind: "complaint", rating: 0, message: "Too slow" }).ok).toBe(true);
    expect(validateFeedback({ staffId: "s1", kind: "complaint", message: "hm" }).ok).toBe(false);
  });

  it("deducts fines from salary and computes net pay", () => {
    const staff = { id: "s1", salary: 90000 };
    const fines = [{ staffId: "s1", amount: 2000 }, { staffId: "s1", amount: 1000 }, { staffId: "s2", amount: 5000 }];
    expect(salarySummary(staff, fines)).toEqual({ salary: 90000, fines: 3000, net: 87000 });
    expect(salarySummary({ id: "s1", salary: 1000 }, fines).net).toBe(0);
  });

  it("links a signed-in account to its roster row and exposes only public fields", () => {
    const staff = [
      { id: "s1", profileId: "u1", email: "a@x.co", name: "A", salary: 1000, duties: "private", role: "staff", outstation: "OLD SCHOOL", photo: "" },
      { id: "s2", profileId: null, email: "b@x.co", name: "B", salary: 2000, duties: "private", role: "staff", outstation: "TIGER BAR", photo: "p.png" },
    ];
    expect(staffForActor(staff, { id: "u1", email: "other@x.co" })?.id).toBe("s1");
    expect(staffForActor(staff, { id: "u9", email: "B@x.co" })?.id).toBe("s2");
    expect(staffForActor(staff, { id: "u9", email: "no@x.co" })).toBeNull();
    expect(publicStaff(staff[0])).toEqual({ id: "s1", name: "A", photo: "", role: "staff", outstation: "OLD SCHOOL" });
    expect(feedbackPath("s 1")).toBe("/feedback?staff=s%201");
    expect(feedbackUrl("s1", "https://jays-bistro.vercel.app/")).toBe("https://jays-bistro.vercel.app/feedback?staff=s1");
  });
});