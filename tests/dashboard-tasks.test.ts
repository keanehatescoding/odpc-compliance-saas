import { expect, test } from "vitest";
import { bucket, byDeadline } from "@/lib/dashboard-tasks";

test("dated work is ordered by urgency across categories, with undated tasks last", () => {
  const tasks = [undefined, 2, 5, -17, 0, -30, undefined, 7, 6].map((days, i) => ({ days, href: "/", text: String(i) }));
  expect(tasks.sort(byDeadline).map(t => t.days)).toEqual([-30, -17, 0, 2, 5, 6, 7, undefined, undefined]);
  expect(tasks.map(bucket)).toEqual(["Overdue", "Overdue", "Next 7 days", "Next 7 days", "Next 7 days", "Next 7 days", "Later", "No date", "No date"]);
  expect(tasks.slice(-2).map(t => t.text)).toEqual(["0", "6"]);
});
