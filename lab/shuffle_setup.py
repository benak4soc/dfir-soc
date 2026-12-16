"""Create the Wazuh -> playbook workflow in a local Shuffle through its REST API.

Usage: python lab/shuffle_setup.py <shuffle_api_key> [shuffle_url]
Reads LAB_TOKEN from .env. Prints the webhook URL to put in the Wazuh integration.
"""

import json
import sys
import time
import uuid
from pathlib import Path
from urllib import request

ROOT = Path(__file__).resolve().parents[1]
PLAYBOOK_URL = "http://host.docker.internal:8088/v1/playbook"


def env_value(name):
    for line in (ROOT / ".env").read_text().splitlines():
        if line.startswith(name + "="):
            return line.split("=", 1)[1].strip()
    return ""


def call(base, key, method, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = request.Request(base + path, data=data, method=method, headers={
        "Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    for attempt in range(5):
        try:
            with request.urlopen(req, timeout=60) as resp:
                body = resp.read().decode()
            return json.loads(body) if body else {}
        except ConnectionError:
            if attempt == 4:
                raise
            time.sleep(3)


def main():
    key = sys.argv[1]
    base = (sys.argv[2] if len(sys.argv) > 2 else "http://localhost:5001").rstrip("/")
    token = env_value("LAB_TOKEN")

    apps = call(base, key, "GET", "/api/v1/apps")
    http_app = next(a for a in apps if a["name"] == "http")
    post = next(a for a in http_app["actions"] if a["name"] == "POST")

    wf = call(base, key, "POST", "/api/v1/workflows", {
        "name": "Wazuh alert to DFIR playbook",
        "description": "Wazuh integration posts here; forwards the alert to the playbook webhook (MISP lookup, IRIS case and alert).",
    })
    wf_id = wf["id"]

    action_id = str(uuid.uuid4())
    trigger_id = str(uuid.uuid4())
    values = {
        "url": PLAYBOOK_URL,
        "body": "$exec",
        "headers": f"Content-Type: application/json\nX-Lab-Token: {token}",
        "verify": "false",
        "timeout": "30",
    }
    params = []
    for p in post["parameters"]:
        p = dict(p)
        p["value"] = values.get(p["name"], p.get("value", ""))
        params.append(p)

    action = {
        "app_name": "http", "app_version": http_app["app_version"], "app_id": http_app["id"],
        "name": "POST", "label": "send_to_playbook", "id": action_id, "environment": "Shuffle",
        "parameters": params, "position": {"x": 400, "y": 200}, "isStartNode": True,
        "is_valid": True, "large_image": "", "errors": [],
    }
    hook_url = f"{base}/api/v1/hooks/webhook_{trigger_id}"
    trigger = {
        "app_name": "Webhook", "app_version": "1.0.0", "trigger_type": "WEBHOOK", "name": "Webhook",
        "label": "wazuh_alert", "id": trigger_id, "status": "running", "environment": "Shuffle",
        "description": "Wazuh integration", "position": {"x": 100, "y": 200}, "large_image": "",
        "parameters": [{"name": "url", "value": hook_url}, {"name": "tmp", "value": ""},
                       {"name": "auth_headers", "value": ""}, {"name": "custom_response_body", "value": ""},
                       {"name": "await_response", "value": "v1"}],
    }
    wf.update({
        "actions": [action], "triggers": [trigger], "start": action_id,
        "branches": [{"id": str(uuid.uuid4()), "source_id": trigger_id, "destination_id": action_id,
                      "label": "", "has_errors": False, "conditions": []}],
    })
    call(base, key, "PUT", f"/api/v1/workflows/{wf_id}", wf)
    call(base, key, "POST", "/api/v1/hooks/new", {
        "name": "wazuh_alert", "type": "webhook", "id": trigger_id, "workflow": wf_id,
        "start": action_id, "environment": "Shuffle", "auth": "", "custom_response": "", "version": "",
    })
    print(json.dumps({"workflow_id": wf_id, "webhook_url": hook_url}))


if __name__ == "__main__":
    main()
