"""
Nymrel MCP Hub - Python Prompt Templates
"""

from typing import Dict, Any, List

ALL_PROMPTS: List[Dict[str, Any]] = [
    {
        "name": "audit-website-ucp",
        "description": "Lists commerce-readiness evidence categories; the local UCP tool does not audit sites."
    },
    {
        "name": "secure-agent-command",
        "description": "Evaluates and sanitizes a proposed shell command through Surety Guard."
    },
    {
        "name": "init-two-seat-mission",
        "description": "Sets up a two-seat Command Studio mission with designated Mission Owner."
    }
]

def render_prompt(name: str, args: Dict[str, Any]) -> Dict[str, Any]:
    if name == "audit-website-ucp":
        url = args.get("targetUrl", "https://nymrel.com")
        return {
            "description": "UCP Audit Prompt",
            "messages": [
                {
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": f"Prepare evidence requirements for {url}. The local nymrel_ucp_audit is template-only, does not fetch or measure a site, and cannot establish purchase authority. Use independently authorized current evidence or report unknown without a score."
                    }
                }
            ]
        }
    if name == "secure-agent-command":
        cmd = args.get("command", "ls")
        return {
            "description": "Secure Command Prompt",
            "messages": [
                {
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": f"Evaluate safety of `{cmd}` using nymrel_surety_guard."
                    }
                }
            ]
        }
    if name == "init-two-seat-mission":
        return {
            "description": "Init Two-Seat Mission Prompt",
            "messages": [
                {
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": "Initialize two-seat Command Studio mission with nymrel_swarm_claim."
                    }
                }
            ]
        }
    raise ValueError(f"Prompt {name} not found")
