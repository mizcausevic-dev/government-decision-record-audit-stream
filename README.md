# government-decision-record-audit-stream

> **Government Decision Record Audit Stream v0.1 draft.** Per-federal / state / local AI-tool decision-record events, hash-chained and signed, designed to bridge federal-agency case-management semantics + state public-records semantics to the Kinetic Gain Protocol Suite audit-stream spine. The Operator surface that lets a federal agency, state DOI, local jurisdiction, or government-tech vendor emit Suite-compliant audit events covering the seven primary government-AI decision surfaces — benefit determination, federal contracting, FOIA processing, tax administration, law enforcement triage, public-services chatbot, regulatory permitting — under one schema with kind enum branching.

Part of the [Kinetic Gain Protocol Suite](https://suite.kineticgain.com). Opens the **GovTech / Public Sector AI** vertical alongside HealthTech, EdTech, PropTech, InsurTech, HR Tech, and FinTech.

> Status: v0.1 draft. Schema at [`schema/government-decision-event.schema.json`](./schema/government-decision-event.schema.json), Node verifier at [`src/verify.mjs`](./src/verify.mjs), canonical example at [`examples/prfsa-govdecide-2026q4/`](./examples/prfsa-govdecide-2026q4/).

## Why this exists

**OMB Memorandum M-24-10** (March 2024) "Advancing Governance, Innovation, and Risk Management for Agency Use of Artificial Intelligence" sets federal-agency AI governance requirements including (a) the Federal AI Use Case Inventory publication, (b) minimum practices for safety-impacting AI, (c) minimum practices for rights-impacting AI including impact assessments + ongoing monitoring + human-review pathways + waiver process. **OMB M-24-18** governs AI procurement. The **AI Bill of Rights blueprint** (OSTP Oct 2022) sets cross-agency principles. **Section 508 of the Rehabilitation Act** + **WCAG 2.1 AA** govern public-facing AI output accessibility. **Privacy Act of 1974** + **FOIA** govern records-of-disclosure + records-access. **NIST AI RMF 1.0** + the Generative AI Profile set the federal-floor risk management framework. **EO 14110** (Biden Oct 2023) + **EO 14179** (Trump Jan 2025 superseding parts of 14110) set executive AI policy. **State government AI laws** (CT SB 1103 + CA AB 2930 + NYC AI Mayoral Action Plan + more) layer additional requirements at the state and local level.

A federal agency, state agency, local jurisdiction, or government-tech vendor needs a single audit-stream architecture that satisfies all of those regulators at once. This repo defines the schema + verifier.

## Three distinct invariants

**Invariant 1: human-agency-officer-required** — events whose `kind` is in the adverse-action-capable set AND whose `ai_recommendation.recommendation` is in `{deny, approve-with-conditions, withhold-fully, withhold-partially}` MUST set `ai_recommendation.human_agency_officer_required = true`. Verifier exits **3**. OMB M-24-10 §5(d) rights-impacting AI human-review expectation.

**Invariant 2: Federal AI Use Case Inventory entry required** — events from federal-jurisdiction agencies (`agency.jurisdiction = "federal"`) on rights-impacting OR safety-impacting AI (`is_rights_impacting = true` OR `is_safety_impacting = true`) MUST include `agent.federal_ai_use_case_inventory_entry` URL pointing to the agency's inventory entry per OMB M-24-10 §3(a). Verifier exits **4**.

**Invariant 3: Classification clearance** — when `resource.classification_level` is present, `agent.agent_clearance_level` MUST meet or exceed it (UNCLASSIFIED < CUI < CONFIDENTIAL < SECRET < TOP-SECRET ordering). E.O. 13526 (classified) + 32 CFR Part 2002 (CUI). Verifier exits **5**.

## The shape

| Field group | Purpose |
| --- | --- |
| `event_id`, `timestamp`, `kind` | 16-kind event taxonomy across benefit determination + federal contracting + FOIA + tax admin + law enforcement + chatbot + regulatory permit + deletion |
| `source` | Emitting system (case mgmt, contracting platform, FOIA platform, vendor AI tool) |
| `subject_ref` | **Tokenized** case / applicant / veteran / tax-account / vendor DUNS-or-UEI / permit / FOIA-request ID — raw SSN, ITIN, EIN, DUNS, UEI, alien-number, name, DOB MUST NOT appear |
| `agency` | jurisdiction (federal / state / local / tribal / territorial) + agency_code + agency_name + `is_safety_impacting` + `is_rights_impacting` (the OMB M-24-10 minimum-practices triggers) |
| `resource` | 14-type resource taxonomy + tokenized ID + logical fields accessed + **`classification_level`** (UNCLASSIFIED / CUI / CONFIDENTIAL / SECRET / TOP-SECRET per E.O. 13526) |
| `regulatory_basis` | 16-doctrine taxonomy spanning OMB M-24-10 (5 codes: minimum practice rights / minimum practice safety / impact assessment / ongoing monitoring / waiver) + OMB M-24-18 procurement + AI Bill of Rights + Section 508 + Privacy Act + FOIA + NIST AI RMF + EO 14110 + EO 14179 + state-government-AI-statute + agency-internal + judicial-order |
| `agent` | AI tool URL + Decision Card URL + optional principal + **`agent_clearance_level`** + **`fedramp_authorization`** (FedRAMP-LI-SaaS / Moderate / High / High+IL5 / Agency-ATO / None-not-federal) + **`federal_ai_use_case_inventory_entry`** URL |
| `records_of_disclosure_status` | Privacy Act §552a(c) disclosure log + FOIA processing log + Section 508 compliance log |
| `section_508_attestation` | OPTIONAL — present when AI tool produces public-facing output; WCAG 2.1 AA attestation URI |
| `signature` | Optional ed25519 |
| `prev_hash`, `hash` | Hash chain (SHA-256 over canonical JSON) |

## Canonical example

[`examples/prfsa-govdecide-2026q4/source.json`](./examples/prfsa-govdecide-2026q4/source.json) — three events from Pacific Region Federal Services Agency's 2026 Q4 benefit-determination stream using VendorG GovDecide v3.x. PRFSA is a federal-jurisdiction agency; the AI tool is flagged `is_rights_impacting=true`. CUI-classified case record; VendorG cleared to CUI level; FedRAMP-Moderate hosting; Federal AI Use Case Inventory entry referenced. Sequence: tokenized application read → approve-with-conditions recommendation at 0.79 confidence with `human_agency_officer_required=true` → human case worker issues conditional-approval notice with WCAG 2.1 AA-compliant output + statutory appeals pathway noted.

## Composes with

| Repo | Role |
| --- | --- |
| [`evidence-bundle-spec`](https://github.com/mizcausevic-dev/evidence-bundle-spec) | Underlying audit-stream conventions |
| Sibling audit streams across 6 prior verticals (HealthTech / EdTech / PropTech / InsurTech / HR Tech / FinTech) | Same architecture, different per-vertical regulator semantics |
| [`kg-suite-vertical-router`](https://github.com/mizcausevic-dev/kg-suite-vertical-router) | Routes `govtech.*` events to this vertical's verification |

## Compliance posture

GovTech-readiness scaffolding for OMB M-24-10 (Mar 2024) federal-agency AI governance + OMB M-24-18 AI procurement + AI Bill of Rights blueprint + Section 508 + Privacy Act of 1974 + FOIA + NIST AI RMF 1.0 + EO 14110 / EO 14179 + state-government-AI statutes. The schema + verifier support an agency's program toward those expectations but do not by themselves establish compliance with any of them. Per the standing public-language guardrail: *readiness · evidence · posture · controls · scaffolding* — never "OMB-M-24-10-compliant" or "FedRAMP-attested" without an external attestation. FedRAMP authorization is a distinct accreditation process; this schema records the authorization level claimed but does not authorize anything.

## License

MIT — see [`LICENSE`](./LICENSE).
