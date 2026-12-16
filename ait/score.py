"""Score UC1-UC7 on all eight AIT scenarios and write ait/results.md and ait/results.json.

    python ait/score.py <ait_root>

<ait_root> holds labels.csv, alerts_raw/ (AIT-ADS) and raw/ (from ait/fetch_raw.py).
"""

import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from dfir_soc import ait  # noqa: E402

OUT = Path(__file__).resolve().parent


def main():
    root = Path(sys.argv[1])
    phases = ait.load_phases(root / "labels.csv")
    scenarios = sorted(phases)
    known = ait.baseline_units(root, scenarios, phases)
    scores, per_rule_fp, examples = [], Counter(), {}
    for sc in scenarios:
        dets = ait.scenario_detections(root, sc, known)
        s = ait.score(sc, dets, phases[sc])
        scores.append(s)
        per_rule_fp.update(s.false_positives)
        for d in dets:
            ph = ait.phase_of(d.time, phases[sc])
            if ph and d.rule_id in ait.RULES and ph in ait.RULES[d.rule_id][1]:
                examples.setdefault((d.rule_id, sc), d)
        print(f"{sc:16s} detections={s.detections:5d} fp={sum(s.false_positives.values()):5d} "
              + " ".join(f"{p}={'Y' if r.detected else '-'}" for p, r in s.phases.items() if r.expected_rules))

    table = ait.markdown_table(scores)
    lines = [
        "# AIT-ADS results for rules 100901-100907",
        "",
        "Cells show whether the phase was detected and the delay from phase start to the first alert.",
        "False positives are deduplicated detections (one per rule and source per 10 minutes) outside every labelled phase window.",
        "",
        table,
        "",
        "## False positives by rule (all scenarios)",
        "",
        "| Rule | Use case | False positives |",
        "|---|---|---|",
    ]
    for rid, (uc, _phs, _m, title) in ait.RULES.items():
        lines.append(f"| {rid} {title} | {uc} | {per_rule_fp.get(rid, 0)} |")
    lines += [
        "",
        "## UC7 DNS exfiltration against AIT per-line labels",
        "",
        "The exfiltration queries in dnsmasq.log run for days, far outside AIT's 1-2 hour dnsteal window,",
        "so the time-window table above cannot credit UC7. Scored per query against the AIT-LDSv2 line labels instead",
        "(a query counts as suspicious when its longest label is at least 30 characters with entropy of at least 4.0 bits per character):",
        "",
        "| Scenario | Labelled exfil queries | Flagged correctly | Missed | Benign flagged | Precision | Recall |",
        "|---|---|---|---|---|---|---|",
    ]
    dns_eval = {}
    for sc in scenarios:
        r = ait.dns_line_eval(root, sc)
        dns_eval[sc] = r
        if r:
            lines.append(f"| {sc} | {r['tp'] + r['fn']} | {r['tp']} | {r['fn']} | {r['fp']} | {r['precision']:.3f} | {r['recall']:.3f} |")
    print("DNS per-line:", {k: (round(v["precision"], 3), round(v["recall"], 3)) for k, v in dns_eval.items() if v})
    lines += ["", "## Phases with no rule", ""]
    for ph, why in ait.NOT_DETECTABLE.items():
        lines.append(f"- **{ph}**: {why}")
    lines += ["", f"Baseline of known systemd units for 100906 (learned before each first attack phase): {len(known)} units."]
    (OUT / "results.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (OUT / "results.json").write_text(json.dumps({
        s.scenario: {
            "phases": {p: {"detected": r.detected, "first_delay_s": r.first_delay, "hits": r.hits,
                           "rules": r.expected_rules} for p, r in s.phases.items()},
            "false_positives": dict(s.false_positives),
            "detections_in_other_phase": dict(s.in_other_phase),
        } for s in scores}, indent=2), encoding="utf-8")
    (OUT / "known_units.txt").write_text("\n".join(sorted(known)) + "\n", encoding="utf-8")
    print()
    print(table)
    print("FP by rule:", dict(per_rule_fp))


if __name__ == "__main__":
    main()
