import { expect, test } from "vitest";
import { bucket, byDeadline } from "@/lib/dashboard-tasks";

test("dated work is ordered by urgency across categories, with undated tasks last", () => {
  const tasks = [undefined, 2, 5, -17, 0, -30, undefined, 7, 6].map((days, i) => ({ days, href: "/", text: String(i) }));
  expect(tasks.sort(byDeadline).map(t => t.days)).toEqual([-30, -17, 0, 2, 5, 6, 7, undefined, undefined]);
  expect(tasks.map(bucket)).toEqual(["Overdue", "Overdue", "Next 7 days", "Next 7 days", "Next 7 days", "Next 7 days", "Later", "No date", "No date"]);
  expect(tasks.slice(-2).map(t => t.text)).toEqual(["0", "6"]);
});

test("a deadline that passed earlier today is overdue without changing its date", () => {
  const passed = { text: "passed", href: "/", days: 0, overdue: true };
  const tasks = [{ text: "today", href: "/", days: 0 }, passed, { text: "yesterday", href: "/", days: -1 }];
  expect(bucket(passed)).toBe("Overdue");
  expect(tasks.sort(byDeadline).map(t => t.text)).toEqual(["yesterday", "passed", "today"]);
  expect(passed.days).toBe(0);
});
