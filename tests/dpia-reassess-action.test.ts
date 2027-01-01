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

const { deleteActivity, saveActivity } = await import("@/app/actions/ropa");
const { saveDpia } = await import("@/app/actions/dpia");
const { activityLog, dpias, memberships, organizations, processingActivities, users } = schema;

const CHILDREN = "Children's data (reg. 49(1)(e))";
const TECHNOLOGY = "Innovative use of technology or ways of working (reg. 49(1)(i))";
const RISK_INCREASED = "A change that may raise the risk to people (reg. 49(1)(d))";
let activityId: string;
let dpiaId: string;

function form(fields: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

/** Saves the activity with only the given screening boxes ticked, and the given sensitive data. */
const editActivity = (...ticked: string[]) => editSensitive([], ...ticked);
const editSensitive = (sensitive: string[], ...ticked: string[]) => {
  const f = form({
    id: activityId,
    name: "Cameras",
    purpose: "Keep the site safe",
    lawfulBasis: "legitimate_interests",
    role: "controller",
    dataSubjects: "Visitors",
    dataCategories: "Images",
    retentionPeriod: "30 days",
    ...Object.fromEntries(ticked.map((t) => [t, "on"])),
  });
  for (const s of sensitive) f.append("sensitiveCategories", s);
  return expect(saveActivity(undefined, f)).rejects.toThrow("redirect:/ropa");
};

/** The approved DPIA's form as the page shows it now, to submit at once or later. */
const openDpia = async () => {
  const d = await stored();
  return {
    id: dpiaId,
    activityId,
    title: d.title,
    description: d.description,
    necessity: d.necessity,
    approvedBy: d.approvedBy,
    approvedOn: d.approvedOn!,
    reviewOn: d.reviewOn!,
    riskDescription: "People are watched",
    riskLikelihood: "possible",
    riskSeverity: "significant",
    riskMitigation: "Signs, and access limits",
    riskResidualLikelihood: "remote",
    riskResidualSeverity: "minimal",
    riskFactorsAsOf: d.updatedAt.toISOString(),
  };
};
const submitDpia = (fields: Record<string, string>) => expect(saveDpia(undefined, form(fields))).rejects.toThrow("redirect:/dpia");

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
    .values({ orgId: o.id, activityId, title: "CCTV", description: "Cameras at the gate", necessity: "Theft", approvedBy: "Head", approvedOn: "2026-01-10", reviewOn: "2027-01-10" })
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

  it("notes when a risk factor was gained, including one removed and added back, but not on other edits", async () => {
    await editActivity("systematicMonitoring", "involvesChildren");
    const first = (await stored()).newRisksAt!;
    expect(first).toBeInstanceOf(Date);
    await editSensitive([], "systematicMonitoring", "involvesChildren");
    expect((await stored()).newRisksAt).toEqual(first);
    await editActivity("systematicMonitoring");
    expect((await stored()).newRisksAt).toEqual(first);
    await editActivity("systematicMonitoring", "involvesChildren");
    expect((await stored()).newRisksAt!.getTime()).toBeGreaterThan(first.getTime());
  });

  it("clears only when confirmed, and keeps the approval", async () => {
    await editActivity("systematicMonitoring", "involvesChildren", "newTechnology");
    await submitDpia(await openDpia());
    expect((await stored()).newRiskFactors).toEqual([CHILDREN, TECHNOLOGY]);
    await submitDpia({ ...(await openDpia()), riskFactorsChecked: "on" });
    expect(await stored()).toMatchObject({ newRiskFactors: [], approvedOn: "2026-01-10", approvedBy: "Head", reviewOn: "2027-01-10" });
    expect(await dpiaLog()).toContain(`confirmed the DPIA “CCTV” covers its activity's new risk factors: ${CHILDREN}; ${TECHNOLOGY}`);
  });

  it("ignores a confirmation from a form opened before the activity changed again", async () => {
    await editActivity("systematicMonitoring", "riskIncreased");
    const opened = await openDpia();
    await editActivity("systematicMonitoring");
    await editActivity("systematicMonitoring", "riskIncreased");
    await submitDpia({ ...opened, riskFactorsChecked: "on" });
    expect((await stored()).newRiskFactors).toEqual([RISK_INCREASED]);
    expect((await dpiaLog()).filter((l) => l.startsWith("confirmed"))).toEqual([]);
  });

  it("marks genetic data added to biometric data, and undoes it when removed", async () => {
    await editSensitive(["Biometric data"], "systematicMonitoring");
    await submitDpia({ ...(await openDpia()), riskFactorsChecked: "on" });
    await editSensitive(["Biometric data", "Genetic data"], "systematicMonitoring");
    expect((await stored()).newRiskFactors).toEqual(["Genetic data (reg. 49(1)(c))"]);
    await editSensitive(["Biometric data"], "systematicMonitoring");
    expect((await stored()).newRiskFactors).toEqual([]);
  });

  it("drops the factors when the activity is deleted, and keeps the DPIA", async () => {
    await editActivity("systematicMonitoring", "involvesChildren");
    await expect(deleteActivity(activityId)).rejects.toThrow("redirect:/ropa");
    expect(await stored()).toMatchObject({ activityId: null, newRiskFactors: [], approvedOn: "2026-01-10" });
  });

  it("drops the factors when the DPIA is unlinked from the activity", async () => {
    await editActivity("systematicMonitoring", "involvesChildren");
    await submitDpia({ ...(await openDpia()), activityId: "" });
    expect((await stored()).newRiskFactors).toEqual([]);
  });

  it("leaves another organisation's DPIA alone", async () => {
    const [other] = await ctx.db.insert(organizations).values({ name: "Other", sector: "education", size: "micro_small" }).returning({ id: organizations.id });
    await ctx.db.update(dpias).set({ orgId: other.id }).where(eq(dpias.id, dpiaId));
    await editActivity("systematicMonitoring", "involvesChildren");
    expect((await stored()).newRiskFactors).toEqual([]);
  });
});
