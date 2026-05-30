# Changelog

## [0.1] — 2026-05-29

### Added

- Initial draft event schema (`schema/government-decision-event.schema.json`).
- 16-kind event taxonomy across benefit determination + federal contracting + FOIA + tax admin + law enforcement + chatbot + regulatory permit + deletion.
- 14-type resource taxonomy + classification_level (UNCLASSIFIED / CUI / CONFIDENTIAL / SECRET / TOP-SECRET) per E.O. 13526.
- 16-doctrine `regulatory_basis` taxonomy spanning OMB M-24-10 (5 codes) + OMB M-24-18 + AI Bill of Rights + Section 508 + Privacy Act + FOIA + NIST AI RMF + EO 14110 + EO 14179 + state-government-AI-statute + agency-internal + judicial-order.
- `agency` block with jurisdiction (federal / state / local / tribal / territorial) + is_safety_impacting + is_rights_impacting (OMB M-24-10 minimum-practices triggers).
- `agent` block with FedRAMP authorization (LI-SaaS / Moderate / High / High+IL5 / Agency-ATO / None) + clearance level + Federal AI Use Case Inventory entry URL.
- `section_508_attestation` block for public-facing AI output.
- THREE orthogonal invariants — first Suite audit stream with three invariants:
  - human-agency-officer-required on adverse-action-capable kinds AND recommendations (exit 3, OMB M-24-10 §5(d))
  - Federal AI Use Case Inventory entry required for federal-jurisdiction rights/safety-impacting events (exit 4, OMB M-24-10 §3(a))
  - Classification clearance: agent_clearance_level meets-or-exceeds resource.classification_level (exit 5, E.O. 13526 + 32 CFR Part 2002)
- Hash chain conventions.
- Node verifier with 6 distinct exit codes.
- Canonical example: PRFSA 2026 Q4 benefit-determination stream — VendorG GovDecide v3.x CUI-clearance + FedRAMP-Moderate + Federal AI Use Case Inventory entry → approve-with-conditions recommendation → human case worker conditional-approval notice with WCAG 2.1 AA-compliant output.

### Not yet

- Federal contracting + FOIA + tax-admin + law-enforcement example streams.
- Cross-jurisdiction overlay (e.g. federal contractor flow-down to state Medicaid AI tool).
- Optional Rust + Go verifiers.
