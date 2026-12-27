from typing import Any

from app.models.entities import BusinessRule


def evaluate_rule_simulation(rule: BusinessRule, inputs: dict[str, Any]) -> dict[str, Any]:
    """Simulate a business rule against provided input parameters and decision table."""
    matched_rows = []
    for idx, row in enumerate(rule.decision_table_json or []):
        when = row.get("when", {})
        is_match = True
        for key, expected in when.items():
            actual = inputs.get(key)
            if isinstance(expected, dict):
                if "gt" in expected and not (actual is not None and float(actual) > float(expected["gt"])):
                    is_match = False
                if "gte" in expected and not (actual is not None and float(actual) >= float(expected["gte"])):
                    is_match = False
                if "lt" in expected and not (actual is not None and float(actual) < float(expected["lt"])):
                    is_match = False
                if "eq" in expected and actual != expected["eq"]:
                    is_match = False
                if "in" in expected and actual not in expected["in"]:
                    is_match = False
            else:
                if actual != expected:
                    is_match = False
        if is_match:
            matched_rows.append({"row_index": idx, "when": when, "then": row.get("then", {})})

    outcome = matched_rows[0]["then"] if matched_rows else {"decision": "default_allow", "matched": False}
    return {
        "rule_code": rule.rule_code,
        "rule_name": rule.name,
        "version": rule.version,
        "inputs": inputs,
        "matched_count": len(matched_rows),
        "conflict_detected": len(matched_rows) > 1,
        "matched_rows": matched_rows,
        "final_outcome": outcome,
    }


def detect_rule_conflicts_and_duplicates(rules: list[BusinessRule]) -> dict[str, Any]:
    conflicts = []
    duplicates = []

    for rule in rules:
        table = rule.decision_table_json or []
        seen_whens = []
        for idx, row in enumerate(table):
            w = row.get("when", {})
            if w in seen_whens:
                conflicts.append(
                    {
                        "rule_code": rule.rule_code,
                        "rule_name": rule.name,
                        "type": "overlapping_decision_row",
                        "detail": f"Row {idx} duplicates condition {w}",
                    }
                )
            seen_whens.append(w)

    for i in range(len(rules)):
        for j in range(i + 1, len(rules)):
            r1, r2 = rules[i], rules[j]
            if r1.expression and r1.expression == r2.expression:
                duplicates.append(
                    {
                        "rule_a": r1.rule_code,
                        "rule_b": r2.rule_code,
                        "reason": "Identical rule expression",
                    }
                )

    return {"conflicts": conflicts, "duplicates": duplicates}
