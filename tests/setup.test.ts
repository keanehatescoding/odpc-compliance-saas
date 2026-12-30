import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import Setup from "@/app/setup/page";
import { blank, setupRegistration, type Draft } from "@/lib/setup";

const state = vi.hoisted(() => ({ sector: "education", draft: null as Draft | null, finished: false }));
vi.mock("@/lib/session", () => ({
  requireActiveOrg: async () => ({ user: { id: "member", name: "Jane Smith" }, org: { id: "org", name: "Example", sector: state.sector } }),
}));
vi.mock("@/lib/queries", () => ({
  listRegistrations: async () => [],
  listActivities: async () => [],
  getSetup: async () => state,
}));
vi.mock("@/app/setup/actions", () => ({ saveSetup: vi.fn() }));

async function render() {
  return renderToStaticMarkup(await Setup());
}

test("setup resumes the member's saved step and activity choices", async () => {
  const welcome = await render();
  expect(welcome).toContain("Welcome to Kinga, Jane");
  expect(welcome).toContain("Skip for now");
  state.draft = { ...blank, step: 1, status: "pending" };
  const waiting = await render();
  expect(waiting).toContain('name="appliedOn"');
  expect(waiting).not.toContain('name="issuedOn"');
  state.draft = { ...blank, step: 2, status: "none", selected: ["student-records"] };
  const school = await render();
  expect(school).toContain('value="student-records"');
  expect(school).toContain('type="checkbox"');
  expect(school).toContain('checked=""');
  expect(school).not.toContain('value="patient-records"');
  state.sector = "health";
  expect(await render()).toContain('value="patient-records"');
  state.draft = { ...blank, step: 3, status: "unsure", selected: ["patient-records", "insurance-claims"] };
  const review = await render();
  expect(review).toContain("Patient medical records");
  expect(review).toContain("Insurance and SHA claims");
  state.finished = true;
  expect(await render()).toContain("Setup complete");
});

test("registration branches discard hidden fields and validate dates", () => {
  const today = "2026-12-30";
  const d: Draft = { ...blank, role: "controller", status: "issued", issuedOn: "2026-01-01", expiresOn: "2028-01-01", appliedOn: "2025-12-10" };
  expect(setupRegistration(d, today).data?.appliedOn).toBeNull();
  expect(setupRegistration({ ...d, expiresOn: "2025-01-01" }, today).error).toBeTruthy();
  expect(setupRegistration({ ...d, status: "pending" }, today).data?.issuedOn).toBeNull();
  expect(setupRegistration({ ...d, status: "pending", appliedOn: "2027-01-01" }, today).error).toBeTruthy();
  expect(setupRegistration({ ...d, status: "unsure" }, today).data).toBeNull();
  expect(setupRegistration({ ...d, status: "none" }, today).data).toBeNull();
});
