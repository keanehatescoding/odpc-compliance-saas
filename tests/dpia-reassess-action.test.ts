import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { openTestDb } from "./helpers/db";

// The actions read the app's db and session; point them at an in-memory database and a fixed signed-in owner.
const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "", name: "owner" }, org: { id: "" } }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireActiveOrg: async () => ({ user: ctx.user, org: ctx.org, role: "owner" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));

const { saveActivity } = await import("@/app/actions/ropa");
const { saveDpia } = await import("@/app/actions/dpia");
const { activityLog, dpias, memberships, organizations, processingActivities, users } = schema;

const CHILDREN = "Children's data (reg. 49(1)(e))";
const TECHNOLOGY = "Innovative use of technology or ways of working (reg. 49(1)(i))";
let activityId: string;
let dpiaId: string;

function form(fields: Record<string, string>, riskFactors: string[] = []): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  for (const r of riskFactors) f.append("riskFactor", r);
  return f;
}

/** Saves the activity with only the given screening boxes ticked. */
const editActivity = (...ticked: string[]) =>
  expect(
    saveActivity(
      undefined,
      form({
        id: activityId,
        name: "Cameras",
        purpose: "Keep the site safe",
        lawfulBasis: "legitimate_interests",
        role: "controller",
        dataSubjects: "Visitors",
        dataCategories: "Images",
        retentionPeriod: "30 days",
        ...Object.fromEntries(ticked.map((t) => [t, "on"])),
      }),
    ),
  ).rejects.toThrow("redirect:/ropa");

const editDpia = (fields: Record<string, string> = {}, riskFactors: string[] = []) =>
  expect(saveDpia(undefined, form({ id: dpiaId, activityId, title: "CCTV", ...fields }, riskFactors))).rejects.toThrow("redirect:/dpia");

const stored = async () => (await ctx.db.select().from(dpias).where(eq(dpias.id, dpiaId)))[0];
const dpiaLog = async () => (await ctx.db.select().from(activityLog).where(eq(activityLog.subjectId, dpiaId))).map((l) => l.summary);

beforeEach(async () => {
  ctx.db = await openTestDb();
  const [u] = await ctx.db.insert(users).values({ email: "owner@sunrise.ke", name: "owner", passwordHash: "scrypt$x" }).returning({ id: users.id });
  const [o] = await ctx.db.insert(organizations).values({ name: "Sunrise", sector: "education", size: "micro_small" }).returning({ id: organizations.id });
  await ctx.db.insert(memberships).values({ orgId: o.id, userId: u.id, role: "owner" });
  ctx.user.id = u.id;
  ctx.org = { id: o.id };
  const [a] = await ctx.db
    .insert(processingActivities)
    .values({ orgId: o.id, name: "Cameras", purpose: "Keep the site safe", lawfulBasis: "legitimate_interests", retentionPeriod: "30 days", systematicMonitoring: true })
    .returning({ id: processingActivities.id });
  activityId = a.id;
  const [d] = await ctx.db
    .insert(dpias)
    .values({ orgId: o.id, activityId, title: "CCTV", approvedBy: "Head", approvedOn: "2026-01-10", reviewOn: "2027-01-10" })
    .returning({ id: dpias.id });
  dpiaId = d.id;
});

describe("marking a DPIA for review when its activity changes", () => {
  it("records a new risk factor once and keeps the approval", async () => {
    await editActivity("systematicMonitoring", "involvesChildren");
    await editActivity("systematicMonitoring", "involvesChildren");
    expect(await stored()).toMatchObject({ newRiskFactors: [CHILDREN], approvedOn: "2026-01-10", approvedBy: "Head" });
    expect(await dpiaLog()).toEqual([`marked the DPIA “CCTV” for review, as its activity has new risk factors: ${CHILDREN}`]);
  });

  it("does nothing when an edit adds no risk factor, and undoes one ticked by mistake", async () => {
    await editActivity("systematicMonitoring");
    expect((await stored()).newRiskFactors).toEqual([]);
    await editActivity("systematicMonitoring", "newTechnology");
    expect((await stored()).newRiskFactors).toEqual([TECHNOLOGY]);
    await editActivity("systematicMonitoring");
    expect((await stored()).newRiskFactors).toEqual([]);
  });

  it("clears only when confirmed, and only the factors the form showed", async () => {
    await editActivity("systematicMonitoring", "involvesChildren", "newTechnology");
    await editDpia({}, [CHILDREN]);
    expect((await stored()).newRiskFactors).toEqual([CHILDREN, TECHNOLOGY]);
    await editDpia({ riskFactorsChecked: "on" }, [CHILDREN]);
    expect((await stored()).newRiskFactors).toEqual([TECHNOLOGY]);
    expect(await dpiaLog()).toContain(`confirmed the DPIA “CCTV” covers its activity's new risk factors: ${CHILDREN}`);
  });

  it("drops the factors when the DPIA is unlinked from the activity", async () => {
    await editActivity("systematicMonitoring", "involvesChildren");
    await editDpia({ activityId: "" });
    expect((await stored()).newRiskFactors).toEqual([]);
  });

  it("leaves another organisation's DPIA alone", async () => {
    const [other] = await ctx.db.insert(organizations).values({ name: "Other", sector: "education", size: "micro_small" }).returning({ id: organizations.id });
    await ctx.db.update(dpias).set({ orgId: other.id }).where(eq(dpias.id, dpiaId));
    await editActivity("systematicMonitoring", "involvesChildren");
    expect((await stored()).newRiskFactors).toEqual([]);
  });
});
