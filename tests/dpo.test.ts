import { describe, expect, it } from "vitest";
import { dpoConflict, dpoDetailsChanged, dpoFormRows, dpoIssues, dpoTodo, nextDpoDetailsChangedOn, publishedDpo, type DpoLike } from "@/lib/dpo";

const none: DpoLike = {
  dpoDesignated: null,
  dpoName: null,
  dpoEmail: null,
  dpoPhone: null,
  dpoJobTitle: null,
  dpoType: null,
  dpoAppointedOn: null,
  dpoNotifiedOn: null,
  dpoDetailsChangedOn: null,
};
const sent: DpoLike = {
  dpoDesignated: true,
  dpoName: "Achieng Otieno",
  dpoEmail: "dpo@sunrise.test",
  dpoPhone: null,
  dpoJobTitle: null,
  dpoType: null,
  dpoAppointedOn: "2026-02-01",
  dpoNotifiedOn: "2026-02-10",
  dpoDetailsChangedOn: "2026-02-01",
};
const today = "2026-10-10";

describe("dpoIssues", () => {
  it("asks whether there is an officer until someone answers", () => {
    expect(dpoIssues(none)).toEqual([{ kind: "unanswered" }]);
    expect(dpoTodo(dpoIssues(none)[0])).toBe("Say whether you have a data protection officer");
  });

  it("asks nothing more of an organisation that has none", () => {
    expect(dpoIssues({ ...none, dpoDesignated: false })).toEqual([]);
  });

  it("is satisfied once the officer is named, reachable and reported", () => {
    expect(dpoIssues(sent)).toEqual([]);
    expect(dpoIssues({ ...sent, dpoEmail: null, dpoPhone: "+254 700 000 001" })).toEqual([]);
  });

  it("lists what a designated officer's record is missing", () => {
    expect(dpoIssues({ ...none, dpoDesignated: true, dpoName: "  " }).map((i) => i.kind)).toEqual(["no_name", "no_contact", "not_notified"]);
  });

  it("flags details changed after they were sent, but not on the day they were sent", () => {
    expect(dpoIssues({ ...sent, dpoDetailsChangedOn: "2026-05-01" })).toEqual([
      { kind: "changed_since_notified", changedOn: "2026-05-01", notifiedOn: "2026-02-10" },
    ]);
    expect(dpoIssues({ ...sent, dpoDetailsChangedOn: "2026-02-10" })).toEqual([]);
  });
});

describe("tracking when the details change", () => {
  it("counts a new officer, or a changed name, email or phone", () => {
    expect(dpoDetailsChanged(none, { dpoDesignated: true })).toBe(true);
    expect(dpoDetailsChanged(sent, { ...sent, dpoEmail: "new@sunrise.test" })).toBe(true);
    expect(dpoDetailsChanged(sent, { ...sent, dpoPhone: "" })).toBe(false);
    expect(dpoDetailsChanged(sent, { ...sent, dpoName: " Achieng Otieno " })).toBe(false);
    expect(dpoDetailsChanged(sent, { ...sent, dpoAppointedOn: "2026-03-01" })).toBe(false);
  });

  it("dates a change today, so it shows as not yet sent", () => {
    const changedOn = nextDpoDetailsChangedOn(sent, { ...sent, dpoEmail: "new@sunrise.test" }, today);
    expect(changedOn).toBe(today);
    expect(dpoIssues({ ...sent, dpoEmail: "new@sunrise.test", dpoDetailsChangedOn: changedOn }).map((i) => i.kind)).toEqual([
      "changed_since_notified",
    ]);
  });

  it("takes the sent date given in the same save as covering the new details", () => {
    // An organisation entering an officer it reported before it used the app.
    const after = { ...sent, dpoDetailsChangedOn: undefined };
    const changedOn = nextDpoDetailsChangedOn(none, after, today);
    expect(changedOn).toBeNull();
    expect(dpoIssues({ ...sent, dpoDetailsChangedOn: changedOn })).toEqual([]);
  });

  it("clears a change date later than the sent date given in the same save", () => {
    const changed = { ...sent, dpoDetailsChangedOn: "2026-05-01" };
    const after = { ...changed, dpoEmail: "new@sunrise.test", dpoNotifiedOn: "2026-04-01" };
    const changedOn = nextDpoDetailsChangedOn(changed, after, today);
    expect(changedOn).toBeNull();
    expect(dpoIssues({ ...after, dpoDetailsChangedOn: changedOn })).toEqual([]);
    // An earlier change date is still true of the details sent.
    expect(nextDpoDetailsChangedOn(sent, { ...sent, dpoEmail: "new@sunrise.test", dpoNotifiedOn: "2026-04-01" }, today)).toBe("2026-02-01");
  });

  it("dates a change made while clearing the sent date, so putting the old date back still flags it", () => {
    const cleared = { ...sent, dpoEmail: "new@sunrise.test", dpoNotifiedOn: null };
    const changedOn = nextDpoDetailsChangedOn(sent, cleared, today);
    expect(changedOn).toBe(today);
    const restored = { ...cleared, dpoDetailsChangedOn: changedOn, dpoNotifiedOn: sent.dpoNotifiedOn };
    expect(nextDpoDetailsChangedOn({ ...cleared, dpoDetailsChangedOn: changedOn }, restored, today)).toBe(today);
    expect(dpoIssues(restored).map((i) => i.kind)).toEqual(["changed_since_notified"]);
  });

  it("keeps the last change date when the details are untouched", () => {
    expect(nextDpoDetailsChangedOn(sent, { ...sent, dpoAppointedOn: "2026-01-15" }, today)).toBe("2026-02-01");
  });
});

describe("publishedDpo", () => {
  it("gives the details to print only for a designated officer with a way to reach them", () => {
    expect(publishedDpo(sent)).toEqual([
      { label: "Name", value: "Achieng Otieno" },
      { label: "Email", value: "dpo@sunrise.test" },
    ]);
    expect(publishedDpo({ ...sent, dpoEmail: null })).toBeNull();
    expect(publishedDpo({ ...sent, dpoDesignated: false })).toBeNull();
  });
});

describe("job title and type", () => {
  it("count as a change to send only once they had an answer", () => {
    expect(dpoDetailsChanged(sent, { ...sent, dpoJobTitle: "Registrar", dpoType: "internal" })).toBe(false);
    const full = { ...sent, dpoJobTitle: "Registrar", dpoType: "internal" };
    expect(dpoDetailsChanged(full, { ...full, dpoJobTitle: "Bursar" })).toBe(true);
    expect(dpoDetailsChanged(full, { ...full, dpoType: "shared" })).toBe(true);
    expect(dpoDetailsChanged(full, { ...full })).toBe(false);
  });

  it("flag jobs that decide how data is used, unless the officer is from outside", () => {
    const job = (dpoJobTitle: string, dpoType: string | null = "internal") => dpoConflict({ ...sent, dpoJobTitle, dpoType });
    for (const t of ["Head of IT", "ICT Manager", "Human Resources Director", "Director, HR", "Legal Counsel", "Compliance manager", "CEO", "Managing Director", "Executive Director", "General Manager", "Head teacher", "Headmistress", "Principal", "School Principal"]) {
      expect(job(t), t).toBe(true);
    }
    for (const t of ["Compliance Officer", "Records officer", "School nurse", "Principal Records Officer", "Audit manager", "Unit head"]) expect(job(t), t).toBe(false);
    expect(job("Head of IT", "external")).toBe(false);
    expect(job("Head of IT", null)).toBe(true);
    expect(dpoConflict({ ...sent, dpoDesignated: false, dpoJobTitle: "Head of IT" })).toBe(false);
  });
});

describe("dpoFormRows", () => {
  const org = { ...sent, name: "Sunrise Academy", sector: "education", kind: "charity" };

  it("fills in the ODPC's form in its own order", () => {
    const rows = dpoFormRows({ ...org, dpoPhone: "0700 000 001", dpoJobTitle: "Registrar", dpoType: "shared" }, [
      { role: "controller", certificateNumber: "C-1" },
      { role: "processor", certificateNumber: "P-2" },
    ]);
    expect(rows.map((r) => r.label)).toEqual([
      "Organisation Name",
      "ODPC Registration Number",
      "Sector",
      "Type of Entity",
      "DPO Full Name",
      "DPO Job Title",
      "DPO Type",
      "Date of Appointment/Designation",
      "Official Email Address",
      "Telephone Number",
    ]);
    const value = Object.fromEntries(rows.map((r) => [r.label, r.value]));
    expect(value).toMatchObject({
      "ODPC Registration Number": "C-1 (controller), P-2 (processor)",
      "Type of Entity": "Private Entity",
      "DPO Type": "Shared",
      "Date of Appointment/Designation": "1 Feb 2026",
    });
  });

  it("leaves blank what isn't recorded", () => {
    const rows = dpoFormRows({ ...org, kind: "public", dpoAppointedOn: null }, [{ role: "controller", certificateNumber: null }]);
    expect(rows.filter((r) => !r.value).map((r) => r.label)).toEqual([
      "ODPC Registration Number",
      "DPO Job Title",
      "DPO Type",
      "Date of Appointment/Designation",
      "Telephone Number",
    ]);
    expect(rows[3].value).toBe("Public Entity");
  });
});
