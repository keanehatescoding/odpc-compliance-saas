# Compliance roadmap

What Kenya's Data Protection Act and its Regulations ask of an organisation, compared with what Kinga helps with today. Written on 30 December 2026 against commit `77ea26a`.

This is a guide to what to build. It isn't legal advice, and the readings here need the same lawyer's review as the rest of Kinga's rules (see "Caveats" in the README). Nothing here has been agreed as work yet.

"Act" is the Data Protection Act, 2019. "Reg." alone means the Data Protection (General) Regulations, 2021. The Registration Regulations and Complaints Regulations are named in full.

## Suggested order

| | What | Why now | Size |
|---|---|---|---|
| 1 | Correct when Kinga recommends a DPIA | It can say "No" where the law lists the processing as high risk | Small |
| 2 | Track the 60 days after sending a DPIA to the ODPC | Processing may have to wait for it | Small |
| 3 | Warn when a breach counts as notifiable by its type of data, and complete the draft notice | A breach can be marked "unlikely" to cause harm when the law says otherwise | Medium |
| 4 | Finish the request steps: telling third parties, lifting a restriction, automated decisions | Duties with no prompt anywhere | Medium |
| 5 | "Do I need to register?" check, and the missing fee band | The first question a small business asks, and charities may be shown the wrong fee | Medium |
| 6 | Complete the processor contract terms, and record sub-processors | The checklist leaves out required terms | Medium |
| 7 | Record data sharing agreements | Nothing exists for sharing between controllers | Medium |
| 8 | Email reminders for reviews | Not a legal duty, but a review date only helps if someone sees it | Medium |

Items 1 to 3 come first because Kinga may give the wrong impression there. The others are things it doesn't cover.

## Partly done

### 1. When a DPIA is recommended

**Law:** Act s.31(1), reg. 49. Regulation 49(1) lists processing considered high risk, and reg. 49(2) requires a DPIA before it starts. Each item stands on its own.

**Today:** `dpiaRecommended` in `src/lib/ropa.ts` needs two triggers, unless the activity has automated decisions or systematic monitoring.

| Reg. 49(1) | Today |
|---|---|
| (a) automated decisions with significant effects | Recommended |
| (b) large-scale use for a new purpose | Not asked |
| (c) biometric or genetic data | Only with another trigger |
| (d) a change that may raise the risk | Not asked |
| (e) sensitive data, or data about children or vulnerable groups | Only with another trigger; vulnerable groups not asked |
| (f) combining datasets from different sources and purposes | Not asked |
| (g) large-scale processing | Not a trigger alone |
| (h) large-scale monitoring of a public area | Recommended (Kinga is broader) |
| (i) innovative technology | Not asked |
| (j) processing that stops someone exercising a right | Not asked |

**To do:** let (c), (e) and (g) recommend a DPIA alone, ask about the rest, and name the regulation in each reason. The result also feeds the dashboard, the CSV export and the compliance report.

**Watch out:** many ordinary activities hold sensitive data, such as staff records, so many customers will see new DPIA prompts. Consider letting one DPIA cover several similar activities, and explain the change to existing customers.

### 2. Sending a DPIA to the ODPC

**Law:** Act s.31(3) and (5), regs. 51 and 52. Reports are to be submitted 60 days before processing. If the ODPC says nothing within 60 days of submission, processing may start and the report is taken as approved (reg. 52(3)).

**Today:** one date, "ODPC consulted on".

**To do:** record when it was submitted, show the day the 60 days end, and record any reply and recommendations.

**Question for the lawyer:** does s.31(5) cover every DPIA, or only those where high risk remains and s.31(3) requires consultation? Kinga currently assumes the second.

Smaller gaps against the Third Schedule template: who owns each risk, and who keeps the DPIA under review.

### 3. Breaches

**Law:** Act s.43, regs. 37 and 38, Second Schedule. A breach is taken to carry a real risk of harm if it involves listed data (for example pay, card or account numbers, debts and certain health details), or an account identifier together with a password or similar. Data that was already public is excluded.

**Today:** the user judges the risk, with no mention of the list. Choosing "unlikely" stops the 72-hour clock.

**To do:**

- Ask whether listed data is involved, and warn before "unlikely" is accepted.
- Add to the draft ODPC notice: how the organisation became aware (reg. 38(1)(a)), a dated account of the steps taken (reg. 38(1)(b)), and the grounds if affected people won't be told (reg. 38(2)). The incident log already holds much of the second.

### 4. Data subject requests

| Duty | Law | Today |
|---|---|---|
| Tell third parties about a correction or erasure | Act s.40(2) | No prompt or record |
| Tell third parties about a restriction | Reg. 7(3)(c) | No prompt or record |
| Restrict instead of erasing when data is needed as evidence, and tell the person | Act s.40(3) | Not offered as an outcome |
| Tell the person before lifting a restriction | Act s.34(2)(b) | No prompt |
| Reconsider an automated decision | Act s.35(3)(b) and (4) | Not a request type |
| Evidence that a representative may act | Reg. 13(3) | Name only |
| Consider anonymous or pseudonymous processing | Reg. 20 | Not a request type |

Automated decisions were left out on purpose, because the Act says "a reasonable period" and gives no number of days. They can still be logged without a deadline. The ODPC's AI guidance also wants a record of each review: who did it, what they considered, the outcome and the time taken.

### 5. Fees

**Law:** Registration Regulations, Second Schedule. Public bodies, and charities and religious institutions, have their own band: KSh 4,000 to register and 2,000 to renew, whatever their size.

**Today:** three sizes only, so a large charity is shown KSh 40,000 and 25,000. Size also sets Kinga's own price, so store the kind of organisation separately.

### 6. Processor contracts

**Law:** Act s.42, regs. 24 and 25.

**Today:** six terms in `CONTRACT_TERMS` (`src/lib/processor.ts`).

**To do:**

- Add the processing details (reg. 24(2)(a)): subject matter, duration, nature and purpose, types of data, whose data, and the controller's obligations and rights.
- Add audit and inspection (reg. 24(2)(f)), and make staff confidentiality explicit (reg. 24(2)(c)).
- Record each sub-processor, the controller's authorisation and whether the same terms apply (reg. 25).

### Other areas

- **Transfers** (Act ss.48–49, regs. 40–48): ask about onward transfers (reg. 47), suggest the access and country terms a transfer agreement can carry (reg. 48, optional), and mention the safeguards accepted in reg. 42. The ODPC's 2026 guidance also expects a transfer impact assessment and checks on cloud providers.
- **Policies** (reg. 23): record that the data protection policy was published, and where. The 2026 guidance adds topics such as internal complaints, breach and DPIA procedures, vendors and data sharing.
- **Data protection officer** (Act s.24): the 2026 guidance has a contact form for the ODPC. Kinga holds most of the answers, but not the job title or whether the officer is internal, external or shared. It could produce the form filled in.
- **Retention audits** (reg. 19(3)–(4)): the log requires something to have been disposed of. An audit that rightly deleted nothing can't be recorded.
- **Enforcement notices** (Complaints Regulations, reg. 18): Kinga mentions the High Court appeal, but not that an organisation can ask the ODPC to review the notice before its period ends.

## Missing

### Do I need to register?

**Law:** Registration Regulations, reg. 13 and Third Schedule. An organisation with turnover below KSh 5 million **and** fewer than 10 employees is exempt, unless it processes data for a listed purpose. Those include education, health, financial services, hospitality, property management, transport, telecoms, gambling, direct marketing businesses and security CCTV. Exempt organisations must still follow Parts IV and VI of the Act.

**To do:** a short check with a clear answer. It could be public, since it would also bring in customers. Later, fill in the registration form from the RoPA.

The numbering inside reg. 13(4) and (5) is muddled in the Gazette copy, so have the reading checked.

### Data sharing agreements

**Law:** reg. 21. Routine sharing between controllers needs an agreement (21(4)). Requests to share are made in writing, with the purpose, duration and safeguards (21(6)).

**To do:** a register like the one for processors, linked to activities.

### Review reminders

Processor contracts, policies, DPIAs, transfers, consents and legitimate interest assessments show overdue reviews only on the dashboard. Add them to the hourly email job, ideally as one summary.

### From guidance rather than law

- **Internal complaints log:** complaints made directly to the organisation, with the date, type and action. Kinga's complaints page covers only ODPC matters.
- **AI:** whether an activity uses AI, what people are told, where the training data came from, who reviews outcomes, and a yearly DPIA review for high-risk uses. New guidance came out in November 2026.

### Low priority

- Reg. 26(3), a direction by the Cabinet Secretary to keep data in Kenya.
- Further sensitive categories under s.47 and marketing guidelines under s.37(3).
- The exemptions in ss.51–53 and regs. 54–57.

## Done

Kinga has a feature for each of these. The gaps above still apply.

| Area | Law |
|---|---|
| Registration, renewal and the 24-month certificate | Act ss.18–21; Registration Regulations, reg. 9 |
| Telling the ODPC about changes within 14 days | Registration Regulations, reg. 15 |
| Data protection officer | Act s.24 |
| Request deadlines | Act ss.26, 34, 36, 38, 40; regs. 7–12 |
| Data collected from others | Act s.28; reg. 6 |
| Privacy notice | Act s.29 |
| Lawful basis and legitimate interests | Act s.30 |
| DPIA register, risk scoring and approval | Act s.31 |
| Consent records | Act s.32; reg. 4 |
| Children's data | Act s.33; reg. 13 |
| Automated decisions | Act s.35; reg. 22 |
| Direct marketing | Act s.37; regs. 14–18 |
| Retention and disposal | Act s.39; reg. 19 |
| Security measures, training and policies | Act s.41; reg. 23 |
| Processor register | Act s.42 |
| Breach clock and draft notices | Act s.43 |
| Sensitive and health data | Act ss.44–46 |
| Transfers outside Kenya | Act ss.48–49 |
| Data kept in Kenya | Act s.50; reg. 26 |
| ODPC complaints and notices | Act ss.56–58, 62–64; Complaints Regulations, reg. 11 |

## Small corrections to make

- `src/lib/dpa.ts` says the fees come from the First Schedule. They are in the Second, and the amounts match.
- The README and `src/lib/dpa.ts` say the size bands' thresholds aren't given here. The Second Schedule sets them by staff numbers and turnover, so the Settings page could show them.
- The README calls the 24-month certificate "assumed". Registration Regulations reg. 9 confirms it.
- The README says the DPIA screening isn't based on official criteria. Update it with item 1.

## Not confirmed

- **Newer amendments.** The comparison used the original published versions. An amendment Bill from 2025 was reported as pending in May 2026, and its current status wasn't confirmed.
- **Guidance not found or read:** separate ODPC notes on DPIAs, consent and registration, and the Data Sharing Code.
- **Guidance read in part:** the key passages of seven ODPC notes, not every page.
- **How it was compared:** by reading the law and the code. The features weren't each tested for this.

## Sources

- [Data Protection Act, 2019](https://www.odpc.go.ke/wp-content/uploads/2024/02/TheDataProtectionAct__No24of2019.pdf)
- [General Regulations, 2021](https://www.odpc.go.ke/wp-content/uploads/2024/03/THE-DATA-PROTECTION-GENERAL-REGULATIONS-2021-1.pdf)
- [Registration Regulations, 2021](https://www.odpc.go.ke/wp-content/uploads/2024/03/THE-DATA-PROTECTION-REGISTRATION-OF-DATA-CONTROLLERS-AND-DATA-PROCESSORS-REGULATIONS-2021.pdf)
- [Complaints Handling and Enforcement Regulations, 2021](https://www.odpc.go.ke/wp-content/uploads/2024/03/THE-DATA-PROTECTION-COMPLAINTS-HANDLING-AND-ENFORCEMENT.pdf)
- ODPC guidance: [data protection officers](https://www.odpc.go.ke/wp-content/uploads/2026/07/ODPC-%E2%80%93-Guidance-Note-for-Data-Protection-Officers-DPOs.pdf), [policies](https://www.odpc.go.ke/wp-content/uploads/2026/07/ODPC-%E2%80%93-Guidance-Note-for-Data-Protection-Policies.pdf), [transfers](https://www.odpc.go.ke/wp-content/uploads/2026/04/Guidance-Note-on-Cross-border-Data-Transfers.pdf), [artificial intelligence](https://odpc.go.ke/wp-content/uploads/2026/11/GUIDANCE-NOTE-ON-ARTIFICIAL-INTELLIGENCE-.pdf), [children's data](https://www.odpc.go.ke/wp-content/uploads/2025/11/ODPC-%E2%80%93-Guidance-Note-for-Processing-Childrens-Data.pdf), [education](https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-for-the-Education-Sector.pdf), [health data](https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-on-Processing-of-Health-Data.pdf)
