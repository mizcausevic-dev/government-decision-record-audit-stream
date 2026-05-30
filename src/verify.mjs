#!/usr/bin/env node
// verify.mjs — Government Decision Record Audit Stream verifier.
//
// Verifies:
//  1. Schema validation against schema/government-decision-event.schema.json.
//  2. Hash chain integrity (canonical-JSON SHA-256, prev_hash chained).
//  3. Human-agency-officer invariant: events whose recommendation could trigger
//     an adverse government action MUST set human_agency_officer_required = true.
//  4. Federal AI Use Case Inventory invariant: for events from federal-jurisdiction
//     agencies on rights-impacting OR safety-impacting AI, the agent MUST include
//     federal_ai_use_case_inventory_entry URL per OMB M-24-10 §3(a).
//  5. Classification clearance invariant: agent.agent_clearance_level MUST meet
//     or exceed resource.classification_level when both are present.
//
// Exit codes:
//   0 — all events valid
//   1 — schema failed
//   2 — chain failed
//   3 — human-agency-officer invariant violated
//   4 — Federal AI Use Case Inventory invariant violated
//   5 — clearance invariant violated
//   6 — usage / IO error

import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const ZERO_HASH = "0".repeat(64);

const ADVERSE_ACTION_CAPABLE_KINDS = new Set([
  "govtech.benefit-determination.recommendation-produced",
  "govtech.benefit-determination.continuing-eligibility-evaluated",
  "govtech.federal-contracting.recommendation-produced",
  "govtech.foia.response-recommended",
  "govtech.regulatory-permit.recommendation-produced"
]);

const ADVERSE_ACTION_CAPABLE_RECOMMENDATIONS = new Set([
  "deny",
  "approve-with-conditions",
  "withhold-fully",
  "withhold-partially"
]);

const CLEARANCE_ORDER = ["UNCLASSIFIED", "CUI", "CONFIDENTIAL", "SECRET", "TOP-SECRET"];
function clearanceMeetsOrExceeds(agentLevel, resourceLevel) {
  if (!agentLevel || !resourceLevel) return true; // both must be present to enforce
  return CLEARANCE_ORDER.indexOf(agentLevel) >= CLEARANCE_ORDER.indexOf(resourceLevel);
}

function canonicalize(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalize).join(",") + "]";
  const keys = Object.keys(value).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalize(value[k])).join(",") + "}";
}

function sha256Hex(s) { return createHash("sha256").update(s, "utf8").digest("hex"); }
function loadJson(path) { return JSON.parse(readFileSync(path, "utf8")); }

function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1) {
    console.error("usage: node src/verify.mjs <events.ndjson>");
    process.exit(6);
  }

  const schema = loadJson(new URL("../schema/government-decision-event.schema.json", import.meta.url));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);

  const raw = readFileSync(args[0], "utf8");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim() !== "");
  const events = lines.map((l, i) => {
    try { return JSON.parse(l); }
    catch (e) { console.error(`event ${i}: not JSON — ${e.message}`); process.exit(1); }
  });

  let schemaErrors = 0;
  for (const [i, ev] of events.entries()) {
    if (!validate(ev)) {
      schemaErrors++;
      console.error(`event ${i} (${ev.event_id ?? "?"}): schema errors`);
      for (const e of validate.errors ?? []) console.error(`  - ${e.instancePath || "/"} ${e.message}`);
    }
  }
  if (schemaErrors > 0) { console.error(`schema validation failed: ${schemaErrors}/${events.length}`); process.exit(1); }

  let chainErrors = 0;
  for (const [i, ev] of events.entries()) {
    const expectedPrev = i === 0 ? ZERO_HASH : events[i - 1].hash;
    if (ev.prev_hash !== expectedPrev) {
      chainErrors++;
      console.error(`event ${i} (${ev.event_id}): prev_hash mismatch`);
      continue;
    }
    const { hash, ...rest } = ev;
    const recomputed = sha256Hex(canonicalize(rest));
    if (hash !== recomputed) {
      chainErrors++;
      console.error(`event ${i} (${ev.event_id}): hash mismatch`);
    }
  }
  if (chainErrors > 0) { console.error(`chain validation failed: ${chainErrors}/${events.length}`); process.exit(2); }

  let humanInLoopErrors = 0;
  for (const [i, ev] of events.entries()) {
    if (!ADVERSE_ACTION_CAPABLE_KINDS.has(ev.kind)) continue;
    if (!ev.ai_recommendation) continue;
    const rec = ev.ai_recommendation.recommendation;
    if (!ADVERSE_ACTION_CAPABLE_RECOMMENDATIONS.has(rec)) continue;
    if (ev.ai_recommendation.human_agency_officer_required !== true) {
      humanInLoopErrors++;
      console.error(`event ${i} (${ev.event_id}): recommendation=${rec} on kind=${ev.kind} requires human_agency_officer_required=true (OMB M-24-10 §5(d) rights-impacting AI human-review expectation)`);
    }
  }
  if (humanInLoopErrors > 0) { console.error(`human-agency-officer invariant violated: ${humanInLoopErrors}`); process.exit(3); }

  let inventoryErrors = 0;
  for (const [i, ev] of events.entries()) {
    if (ev.agency?.jurisdiction !== "federal") continue;
    const rightsImpacting  = ev.agency?.is_rights_impacting === true;
    const safetyImpacting  = ev.agency?.is_safety_impacting === true;
    if (!rightsImpacting && !safetyImpacting) continue;
    if (!ev.agent?.federal_ai_use_case_inventory_entry) {
      inventoryErrors++;
      console.error(`event ${i} (${ev.event_id}): federal-jurisdiction rights/safety-impacting AI event requires agent.federal_ai_use_case_inventory_entry URL (OMB M-24-10 §3(a))`);
    }
  }
  if (inventoryErrors > 0) { console.error(`Federal AI Use Case Inventory invariant violated: ${inventoryErrors}`); process.exit(4); }

  let clearanceErrors = 0;
  for (const [i, ev] of events.entries()) {
    const resourceLevel = ev.resource?.classification_level;
    const agentLevel    = ev.agent?.agent_clearance_level;
    if (!clearanceMeetsOrExceeds(agentLevel, resourceLevel)) {
      clearanceErrors++;
      console.error(`event ${i} (${ev.event_id}): agent_clearance_level=${agentLevel} does NOT meet resource.classification_level=${resourceLevel} (E.O. 13526 / 32 CFR Part 2002 violation)`);
    }
  }
  if (clearanceErrors > 0) { console.error(`Classification clearance invariant violated: ${clearanceErrors}`); process.exit(5); }

  console.log(`OK — ${events.length} events validated, chain intact, human-in-loop + Federal AI Use Case Inventory + classification clearance invariants preserved.`);
}

main();
