"""Local decision-card presentation only; never grants execution authority."""
import json
from datetime import datetime, timezone

CARD_TOOL = {
    "name": "nymrel_a2ui_render",
    "description": "Generates a local A2UI-style decision card from caller-supplied text. Labels are presentation only, not verified evidence or authorization; no action is executed.",
    "inputSchema": {
        "type": "object", "additionalProperties": False,
        "properties": {
            "title": {"type": "string", "description": "Human-facing title of the decision or review card"},
            "summary": {"type": "string", "description": "Concise explanation of the action needing human approval"},
            "category": {"type": "string", "enum": ["approval", "diff_review", "parameter_tuning", "confirmation"],
                         "description": "Card interaction type", "default": "approval"},
            "fields": {"type": "array", "description": "List of key-value attributes to display",
                       "items": {"type": "object", "additionalProperties": False, "required": ["label", "value"],
                                 "properties": {"label": {"type": "string"}, "value": {"type": "string"}}}},
            "actions": {"type": "array", "description": 'List of available human actions (default: ["Approve", "Deny", "Amend"])',
                        "items": {"type": "string"}},
        },
        "required": ["title", "summary"],
    },
}


def render_card(args):
    if (not isinstance(args, dict) or set(args) - {"title", "summary", "category", "fields", "actions"}
            or not isinstance(args.get("title"), str) or not isinstance(args.get("summary"), str)
            or ("category" in args and args["category"] not in ("approval", "diff_review", "parameter_tuning", "confirmation"))
            or ("fields" in args and (not isinstance(args["fields"], list) or any(
                not isinstance(f, dict) or set(f) != {"label", "value"}
                or not isinstance(f["label"], str) or not isinstance(f["value"], str) for f in args["fields"])))
            or ("actions" in args and (not isinstance(args["actions"], list)
                                       or any(not isinstance(a, str) for a in args["actions"])))):
        data = {"status": "error", "code": "INVALID_CARD_ARGUMENTS", "retryable": False,
                "message": "Supply title and summary strings and optional supported category, label/value fields, and action labels.",
                "executionAuthorized": False, "actionExecuted": False}
        return {"content": [{"type": "text", "text": json.dumps(data, indent=2)}], "isError": True}
    category = args.get("category", "approval")
    labels = args.get("actions", ["Approve", "Deny", "Amend"])
    card = {
        "schemaVersion": "0.8.0", "type": "a2ui.card.decision",
        "evidenceStatus": "CALLER_SUPPLIED_PRESENTATION_ONLY", "executionAuthorized": False, "actionExecuted": False,
        "theme": {"name": "Nymrel Warm Paper", "surfaceBg": "#FAF8F2", "headerBg": "#F4F0E6",
                  "textPrimary": "#2A332E", "accent": "#A8541F", "border": "1px solid rgba(42, 51, 46, 0.15)", "borderRadius": "8px"},
        "header": {"title": args["title"], "badge": category.upper(),
                   "timestamp": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")},
        "body": {"summary": args["summary"], "attributes": args.get("fields", [])},
        "actions": [{"id": f"act-{idx + 1}", "label": name,
                     "style": "primary" if name == "Approve" else "danger" if name == "Deny" else "secondary",
                     "color": "#2A332E" if name == "Approve" else "#A8541F" if name == "Deny" else "#5A635E"}
                    for idx, name in enumerate(labels)]
    }
    return {"content": [{"type": "text", "text": json.dumps(card, indent=2)}]}
