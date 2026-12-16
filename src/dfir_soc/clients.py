"""Clients for DFIR-IRIS case management and MISP indicator lookup."""

import json
import os
import ssl
from urllib import error, request


def _tls_context():
    """Lab instances use self-signed certificates; set DFIR_TLS_VERIFY=0 to accept them."""
    if os.environ.get("DFIR_TLS_VERIFY", "1").strip().lower() in ("0", "false", "no"):
        return ssl._create_unverified_context()
    return None


class IrisClient:
    # DFIR-IRIS v2.4.x routes. The /api/v2/... routes only exist in later releases.
    CASE_PATH = "/manage/cases/add"
    ALERT_PATH = "/alerts/add"

    def __init__(self, base_url, api_key, customer_id=1, classification_id=1, severity_id=4,
                 alert_status_id=2):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.customer_id = customer_id
        self.classification_id = classification_id
        self.severity_id = severity_id
        self.alert_status_id = alert_status_id

    def create_case(self, name, description, soc_id):
        return self._post(self.CASE_PATH, {
            "case_name": name,
            "case_description": description,
            "case_customer": self.customer_id,
            "case_soc_id": soc_id,
            "classification_id": self.classification_id,
        })

    def create_alert(self, title, description, source_ref, context):
        return self._post(self.ALERT_PATH, {
            "alert_title": title,
            "alert_description": description,
            "alert_severity_id": self.severity_id,
            "alert_status_id": self.alert_status_id,
            "alert_customer_id": self.customer_id,
            "alert_classification_id": self.classification_id,
            "alert_source": "Wazuh",
            "alert_source_ref": source_ref,
            "alert_context": context,
            "alert_tags": "dfir-lab",
        })

    def _post(self, path, payload):
        body = json.dumps(payload).encode()
        call = request.Request(
            self.base_url + path,
            data=body,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )
        try:
            with request.urlopen(call, timeout=60, context=_tls_context()) as response:
                return json.loads(response.read().decode())
        except error.HTTPError as exc:
            detail = exc.read().decode(errors="replace")
            raise RuntimeError(f"IRIS {path} returned {exc.code}: {detail[:400]}") from exc
        except (error.URLError, TimeoutError) as exc:
            raise RuntimeError(f"IRIS {path} unreachable: {getattr(exc, 'reason', exc)}") from exc


class MispClient:
    def __init__(self, base_url, api_key):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key

    def lookup(self, value):
        body = json.dumps({"returnFormat": "json", "value": value, "limit": 5}).encode()
        call = request.Request(
            self.base_url + "/attributes/restSearch",
            data=body,
            headers={
                "Authorization": self.api_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )
        try:
            with request.urlopen(call, timeout=60, context=_tls_context()) as response:
                payload = json.loads(response.read().decode())
        except error.URLError as exc:
            return {"status": "unavailable", "value": value, "attributes": [], "error": str(exc.reason)}
        attributes = payload.get("response", {}).get("Attribute", [])
        return {
            "status": "hit" if attributes else "miss",
            "value": value,
            "attributes": [
                {
                    "category": item.get("category", ""),
                    "type": item.get("type", ""),
                    "comment": item.get("comment", ""),
                    "event_id": item.get("event_id", ""),
                }
                for item in attributes
            ],
        }
