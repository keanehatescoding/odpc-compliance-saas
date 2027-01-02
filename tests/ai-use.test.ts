import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import {
  activitiesWithAiUseIssues,
  AI_USE_GAP,
  aiAssessmentDue,
  aiDpiaReviewTooLate,
  aiUseFinding,
  aiUseIssues,
  type AiUseLike,
  aiUseNotice,
  aiUseTodo,
} from "@/lib/ai-use";
import { openTestDb } from "./helpers/db";

const { organizations, processingActivities } = schema;
const TODAY = "2027-01-02";

const chatbot: AiUseLike = {
  name: "Enquiries",
  role: "controller",
  usesAi: true,
  aiSystem: "Chatbot by Acme",
  aiRisk: "lower",
  aiNotice: "A chatbot answers first",
  aiTrainingData: "The provider's own data",
  aiReviewer: "Front office",
  aiAssessedOn: "2025-06-01",
  sensitiveCategories: [],
  involvesChildren: false,
  vulnerableGroups: false,
};
const blank: AiUseLike = { ...chatbot, aiSystem: " ", aiRisk: null, aiNotice: "", aiTrainingData: "", aiReviewer: "", aiAssessedOn: null };

describe("aiUseIssues", () => {
  it("asks nothing of an activity that doesn't use AI, or a full record", () => {
    expect(aiUseIssues({ ...blank, usesAi: false }, TODAY)).toEqual([]);
    expect(aiUseIssues(chatbot, TODAY)).toEqual([]);
  });

  it("lists everything missing, each with what to do", () => {
    const issues = aiUseIssues(blank, TODAY);
    expect(issues).toEqual(["no_system", "no_risk", "no_notice", "no_training_data", "no_reviewer", "not_assessed"]);
    for (const i of issues) expect(AI_USE_GAP[i]).toBeTruthy();
  });

  it("leaves what people are told to the controller", () => {
    expect(aiUseIssues({ ...chatbot, aiNotice: "", role: "processor" }, TODAY)).toEqual([]);
    expect(aiUseIssues({ ...chatbot, aiNotice: "", role: null }, TODAY)).toEqual(["no_notice"]);
  });

  it.each([{ sensitiveCategories: ["Health status"] }, { involvesChildren: true }, { vulnerableGroups: true }])(
    "questions a low risk for %o",
    (answers) => {
      expect(aiUseIssues({ ...chatbot, ...answers }, TODAY)).toEqual(["risk_too_low"]);
      expect(aiUseIssues({ ...chatbot, ...answers, aiRisk: "high", aiAssessedOn: TODAY }, TODAY)).toEqual([]);
    },
  );

  it("wants a high-risk use assessed every year, and no other", () => {
    const high = { ...chatbot, aiRisk: "high", aiAssessedOn: "2026-01-02" };
    expect(aiAssessmentDue(high)).toBe("2027-01-02");
    expect(aiUseIssues(high, "2027-01-01")).toEqual([]);
    expect(aiUseIssues(high, TODAY)).toEqual(["assessment_due"]);
    expect(aiAssessmentDue(chatbot)).toBeNull();
  });
});

describe("in words", () => {
  it("gives one next step and one finding for an activity", () => {
    expect(aiUseTodo(chatbot, ["no_training_data", "assessment_due"])).toBe(
      "For the AI used in Enquiries, say where the training data came from and assess it again",
    );
    expect(aiUseFinding(chatbot, ["risk_too_low", "no_training_data", "assessment_due"])).toBe(
      "Enquiries uses AI, and the record doesn't say where the training data came from. The AI used in Enquiries is marked as not high risk, but the activity involves sensitive personal data, children or vulnerable groups. The high-risk AI used in Enquiries was last assessed on 1 Jun 2025, a year or more ago.",
    );
    expect(activitiesWithAiUseIssues([chatbot, blank], TODAY).map((x) => x.activity)).toEqual([blank]);
  });

  it("tells people AI is used even when the record doesn't say more", () => {
    expect(aiUseNotice(chatbot)).toBe("A chatbot answers first");
    expect(aiUseNotice(blank)).toContain("artificial intelligence");
    expect(aiUseNotice({ ...chatbot, usesAi: false })).toBeNull();
  });
});

describe("aiDpiaReviewTooLate", () => {
  const high = { usesAi: true, aiRisk: "high" };
  it("wants the DPIA of a high-risk use reviewed within a year of approval", () => {
    expect(aiDpiaReviewTooLate(high, { approvedOn: "2026-05-01", reviewOn: "2027-05-01" })).toBe(false);
    expect(aiDpiaReviewTooLate(high, { approvedOn: "2026-05-01", reviewOn: "2027-05-02" })).toBe(true);
    expect(aiDpiaReviewTooLate(high, { approvedOn: "2026-05-01", reviewOn: null })).toBe(true);
  });
  it("says nothing about a draft or any other use", () => {
    expect(aiDpiaReviewTooLate(high, { approvedOn: null, reviewOn: null })).toBe(false);
    expect(aiDpiaReviewTooLate({ usesAi: true, aiRisk: "lower" }, { approvedOn: "2026-05-01", reviewOn: null })).toBe(false);
  });
});

describe("in the database", () => {
  let db: Db;
  let id: string;
  beforeEach(async () => {
    db = await openTestDb();
    const [org] = await db.insert(organizations).values({ name: "Haraka Credit", sector: "fintech", size: "micro_small" }).returning();
    [{ id }] = await db
      .insert(processingActivities)
      .values({ orgId: org.id, name: "Enquiries", purpose: "Answer questions", lawfulBasis: "contract", retentionPeriod: "1 year" })
      .returning();
  });
  const update = (set: Partial<typeof processingActivities.$inferInsert>) =>
    db.update(processingActivities).set(set).where(eq(processingActivities.id, id));

  it("keeps the details only on an activity that uses AI", async () => {
    for (const set of [
      { aiSystem: "Chatbot" },
      { aiRisk: "lower" as const },
      { aiNotice: "Told" },
      { aiTrainingData: "Theirs" },
      { aiReviewer: "Me" },
      { aiAssessedOn: TODAY },
    ])
      await expect(update(set)).rejects.toThrow();
    await update({ usesAi: true, aiSystem: "Chatbot", aiRisk: "lower", aiAssessedOn: TODAY });
    await expect(update({ usesAi: false })).rejects.toThrow();
  });
});
