import { describe, expect, it } from "vitest";
import { feeBand, ODPC_FEES } from "@/lib/dpa";
import { checkRegistration, ODPC_PURPOSES, SCHEDULE_PURPOSES, sizeBand, type CheckAnswers, type CheckPurpose } from "@/lib/registration-check";

const small: CheckAnswers = { kind: "private", staff: "under_10", turnover: "under_5m", role: "controller", purposes: [] };

describe("checkRegistration", () => {
  it("exempts a small business doing none of the listed work", () => {
    expect(checkRegistration(small).outcome).toBe("exempt");
  });

  it("needs both limits met for the exemption (reg. 13(2))", () => {
    const staff = checkRegistration({ ...small, staff: "10_50" });
    expect(staff).toMatchObject({ outcome: "required", band: "micro_small" });
    expect(staff.reasons).toEqual(["You have 10 or more staff."]);
    expect(checkRegistration({ ...small, turnover: "5m_50m" })).toMatchObject({ outcome: "required", band: "micro_small" });
  });

  it("requires registration at exactly KSh 5 million, at the micro and small fee", () => {
    expect(checkRegistration({ ...small, turnover: "exactly_5m", staff: "51_99" })).toMatchObject({ outcome: "required", band: "micro_small" });
    expect(checkRegistration({ ...small, turnover: "exactly_5m" }).outcome).toBe("required");
  });

  it.each(Object.keys(SCHEDULE_PURPOSES) as CheckPurpose[])("requires registration for %s whatever the size (Third Schedule)", (p) => {
    expect(checkRegistration({ ...small, purposes: [p] }).outcome).toBe("required");
  });

  it.each(Object.keys(ODPC_PURPOSES) as CheckPurpose[])("says the ODPC, not the Schedule, expects registration for %s", (p) => {
    const r = checkRegistration({ ...small, purposes: [p] });
    expect(r.outcome).toBe("odpc_expects");
    expect(r.reasons[0]).toContain("The ODPC says");
  });

  it("says the ODPC expects small charities and public bodies to register, at their flat fee", () => {
    expect(checkRegistration({ ...small, kind: "charity" })).toMatchObject({ outcome: "odpc_expects", band: "charity" });
    expect(checkRegistration({ ...small, kind: "public" })).toMatchObject({ outcome: "odpc_expects", band: "public" });
  });

  it("gives the Regulations' answer when both apply, and calls a charity's turnover its budget", () => {
    const r = checkRegistration({ ...small, kind: "charity", turnover: "over_50m", staff: "100_plus", purposes: ["insurance"] });
    expect(r).toMatchObject({ outcome: "required", band: "charity" });
    expect(r.reasons).toContain("Your yearly budget is KSh 5 million or more.");
  });

  it("counts two registrations for a controller that is also a processor", () => {
    expect(checkRegistration({ ...small, role: "both" }).registrations).toBe(2);
    expect(checkRegistration({ ...small, role: "processor" }).registrations).toBe(1);
  });
});

describe("sizeBand", () => {
  it("moves up only when staff and turnover both pass the limit, as in the ODPC's examples", () => {
    expect(sizeBand("10_50", "5m_50m")).toBe("micro_small");
    expect(sizeBand("51_99", "over_50m")).toBe("medium");
    expect(sizeBand("51_99", "under_5m")).toBe("micro_small");
    expect(sizeBand("100_plus", "over_50m")).toBe("large");
  });
});

describe("feeBand", () => {
  it("charges a large charity or public body the flat fee, and a business by size", () => {
    for (const kind of ["charity", "public"]) expect(ODPC_FEES[feeBand({ kind, size: "large" })]).toEqual({ registration: 4_000, renewal: 2_000 });
    expect(ODPC_FEES[feeBand({ kind: "private", size: "large" })]).toEqual({ registration: 40_000, renewal: 25_000 });
  });
});
