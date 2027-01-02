# Compliance roadmap

What Kenya's Data Protection Act and its Regulations ask of an organisation, compared with what Kinga helps with today. Written on 30 December 2026 against commit `77ea26a`.

This is a guide to what to build. It isn't legal advice, and the readings here need the same lawyer's review as the rest of Kinga's rules (see "Caveats" in the README). Nothing here has been agreed as work yet.

"Act" is the Data Protection Act, 2019. "Reg." alone means the Data Protection (General) Regulations, 2021. The Registration Regulations and Complaints Regulations are named in full.

## Suggested order

| | What | Why now | Size |
|---|---|---|---|
| 1 | Correct when Kinga recommends a DPIA | Done: it now follows reg. 49 | Small |
| 2 | Track the 60 days after sending a DPIA to the ODPC | Done: the DPIA shows when they end, and keeps the reply | Small |
| 3 | Warn when a breach counts as notifiable by its type of data, and complete the draft notice | Done: Kinga asks about the listed data first, and the draft follows reg. 38 | Medium |
| 4 | Finish the request steps | Done: third parties, restricting data, automated decisions, representatives and anonymity | Medium |
| 5 | "Do I need to register?" check, and the missing fee band | Done: a public page answers it, and charities and public bodies see their flat fee | Medium |
| 6 | Complete the processor contract terms, and record sub-processors | Done: the checklist follows reg. 24, and each processor lists who it passes data to | Medium |
| 7 | Record data sharing agreements | Done: a register of who data is shared with, and the agreement or request behind it | Medium |
| 8 | Email reminders for reviews | Done: one summary email when something new is due for review | Medium |

Items 1 to 3 come first because Kinga may give the wrong impression there. The others are things it doesn't cover.

## Partly done

### 1. When a DPIA is recommended

**Law:** Act s.31(1), reg. 49. Regulation 49(1) lists processing considered high risk, and reg. 49(2) requires a DPIA before it starts. Each item stands on its own.

**Done since this was written:** any one item in reg. 49(1) now recommends a DPIA, the activity form asks about the items it didn't cover, and each reason names its paragraph. Before, two reasons were needed unless the activity had automated decisions or systematic monitoring. A DPIA is also marked for review when its activity gains a risk factor.

**Still open:** a DPIA belongs to one activity, so similar activities each need their own. Consider letting one cover several.

### 2. Sending a DPIA to the ODPC

**Law:** Act s.31(3) and (5), regs. 51 and 52. Reports are to be submitted 60 days before processing. If the ODPC says nothing within 60 days of submission, processing may start and the report is taken as approved (reg. 52(3)).

**Done since this was written:** a DPIA records when it was sent to the ODPC, shows the day the 60 days end, and records when the ODPC replied and what it said. Before, there was one date, "ODPC consulted on".

**Question for the lawyer:** does s.31(5) cover every DPIA, or only those where high risk remains and s.31(3) requires consultation? Kinga currently assumes the second.

Smaller gaps against the Third Schedule template: who owns each risk, and who keeps the DPIA under review.

### 3. Breaches

**Law:** Act s.43, regs. 37 and 38, Second Schedule. A breach is taken to carry a real risk of harm if it involves listed data (for example pay, card or account numbers, debts and certain health details), or an account identifier together with a password or similar. Data that was already public is excluded.

**Done since this was written:**

- Kinga asks whether listed data was exposed. A controller can't choose "unlikely" without answering, and is warned if it was. They can still confirm that harm is unlikely, with reasons. Breaches ruled out before this keep their status and are flagged for a check.
- The draft ODPC notice says how the organisation became aware (reg. 38(1)(a)), lists the steps taken from the incident log entries you choose (reg. 38(1)(b)), and gives the grounds if affected people won't be told (reg. 38(2)).

**Question for the lawyer:** reg. 37 says such a breach "is taken" to carry a real risk. Can an organisation still conclude that harm is unlikely, for example because nobody got the data?

### 4. Data subject requests

| Duty | Law | Today |
|---|---|---|
| Tell third parties about a correction or erasure | Act s.40(2) | Done: asked and recorded on the request |
| Tell third parties about a restriction | Reg. 7(3)(c) | Done: asked and recorded on the request |
| Restrict instead of erasing when data is needed as evidence, and tell the person | Act s.40(3) | Done: an outcome for corrections and erasures |
| Tell the person before lifting a restriction | Act s.34(2)(b) | Done: prompted and recorded on the request |
| Reconsider an automated decision | Act s.35(3)(b) and (4) | Done: a request type with no deadline |
| Evidence that a representative may act | Reg. 13(3) | Done: asked and recorded on the request |
| Consider anonymous or pseudonymous processing | Reg. 20 | Done: a request type with no deadline |

Automated decisions have no deadline, because the Act says "a reasonable period" and gives no number of days. The ODPC's AI guidance wants a record of each review, so the request asks who did it, what they considered and the outcome, and shows the time taken.

### 5. Fees

**Law:** Registration Regulations, Second Schedule. Public bodies, and charities and religious institutions, have their own band: KSh 4,000 to register and 2,000 to renew, whatever their size.

**Done since this was written:** Settings and sign-up ask for the type of organisation, separately from size, and every fee Kinga shows follows it.

### 6. Processor contracts

**Law:** Act s.42, regs. 24 and 25.

**Done since this was written:** the checklist covers every particular in reg. 24(2), with the provision beside each. A processor's page records who it passes the data to, when the organisation authorised it and whether the same terms apply (reg. 25).

### Other areas

- **Transfers** (Act ss.48–49, regs. 40–48): done. A transfer record needs the condition on onward transfers (reg. 47) before it counts as finished. Its checklist covers the optional access and country terms (reg. 48), the safeguards reg. 42 accepts and the details reg. 41(2) wants documented. It can also keep the transfer impact assessment and cloud provider checks from the ODPC's 2026 guidance. The check on data that has to stay in Kenya now looks at the companies a processor uses, too.
- **Policies** (reg. 23): done. A policy's record says when and where it was published, and an approved data protection policy that isn't published counts as open. Its topics can be ticked off against reg. 23(2) and the ODPC's 2026 guidance.
- **Data protection officer** (Act s.24): done. Settings keeps the officer's job title and whether they are internal, external or shared, and fills in the contact form from the ODPC's 2026 guidance. It also points out a job title the guidance says may conflict with the role.
- **Retention audits** (reg. 19(3)–(4)): done. The disposal log takes a check that found nothing to remove, which counts as the activity's round.
- **Enforcement notices** (Complaints Regulations, reg. 18): done. The notice's page says how to ask the ODPC for a review and records it. It also counts the 30 days to appeal from the day the notice was served (reg. 19), where it used to count from the day it was closed.

## Missing

### Do I need to register?

**Law:** Registration Regulations, reg. 13 and Third Schedule. An organisation with turnover below KSh 5 million **and** fewer than 10 employees is exempt, unless it processes data for a listed purpose. Those include education, health, financial services, hospitality, property management, transport, telecoms, gambling, direct marketing businesses and security CCTV. Exempt organisations must still follow Parts IV and VI of the Act.

**Done since this was written:** a public page, `/do-i-need-to-register`, gives one of three answers: the Regulations require it, the ODPC expects it, or probably exempt. The middle one is there because the ODPC's FAQ names more organisations than the Third Schedule does.

Signed in, an organisation can save its answer, and an exempt one is no longer prompted to register. It's asked to check again after a year.

**Still to do:** fill in the registration form from the RoPA.

The numbering inside reg. 13(4) and (5) is muddled in the Gazette copy, so have the reading checked.

### Data sharing agreements

**Law:** reg. 21. Routine sharing between controllers needs an agreement (21(4)). Requests to share are made in writing, with the purpose, duration and safeguards (21(6)).

**Done since this was written:** a register of the organisations data is shared with, linked to activities. Routine sharing with nothing signed is marked "No agreement", a one-off needs a written request, and each entry keeps the purpose, how long the data is kept and the safeguards.

When a law requires the sharing, such as PAYE returns, Kinga asks for neither an agreement nor a written request, and doesn't insist on how long the data is kept or how it is protected. Reg. 21 doesn't make that exception, so have the reading checked.

### From guidance rather than law

- **Internal complaints log:** complaints made directly to the organisation, with the date, type and action. **Done since this was written:** a log of its own, separate from the ODPC complaints page. It also records the check on anyone complaining for another person, and that people were told they can go to the Data Commissioner.
- **AI:** whether an activity uses AI, what people are told, where the training data came from, who reviews outcomes, and a yearly DPIA review for high-risk uses. New guidance came out in November 2026. **Done since this was written:** each activity can record all of these, and a high-risk use is flagged for a DPIA reviewed within a year.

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
| Processor register, contract terms and sub-processors | Act s.42; regs. 24–25 |
| Data sharing agreements and requests | Reg. 21 |
| Breach clock and draft notices | Act s.43 |
| Sensitive and health data | Act ss.44–46 |
| Transfers outside Kenya | Act ss.48–49 |
| Data kept in Kenya | Act s.50; reg. 26 |
| Internal complaints | 2026 guidance note on policies |
| ODPC complaints and notices | Act ss.56–58, 62–64; Complaints Regulations, reg. 11 |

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
