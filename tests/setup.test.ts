import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import Setup from "@/app/(app)/setup/page";

const state = vi.hoisted(() => ({ sector: "education", registrations: 0, activities: 0 }));
vi.mock("@/lib/session", () => ({
  requireActiveOrg: async () => ({ org: { id: "org", name: "Example", sector: state.sector } }),
}));
vi.mock("@/lib/queries", () => ({
  listRegistrations: async () => Array(state.registrations),
  listActivities: async () => Array(state.activities),
}));
vi.mock("@/app/actions/ropa", () => ({ addTemplates: vi.fn() }));
vi.mock("@/app/actions/registrations", () => ({ saveRegistration: vi.fn() }));

async function render(step?: string) {
  return renderToStaticMarkup(await Setup({ params: Promise.resolve({}), searchParams: Promise.resolve({ step }) }));
}

test("setup follows saved records, allows skipping registration and prioritises the business sector", async () => {
  const first = await render();
  expect(first).toContain('name="appliedOn"');
  expect(first).toContain("/setup?step=activities");
  const school = await render("activities");
  expect(school).toContain('value="student-records"');
  expect(school).not.toContain('value="patient-records"');
  expect(school).not.toContain('checked=""');
  state.activities = 1;
  expect(await render()).toContain('name="appliedOn"');
  state.registrations = 1;
  expect(await render()).toContain("See next steps");
  state.activities = 0;
  state.sector = "health";
  expect(await render()).toContain('value="patient-records"');
});
