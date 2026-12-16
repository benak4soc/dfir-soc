# AIT-ADS results for rules 100901-100907

Cells show whether the phase was detected and the delay from phase start to the first alert.
False positives are deduplicated detections (one per rule and source per 10 minutes) outside every labelled phase window.

| Phase | Rules | fox | harrison | russellmitchell | santos | shaw | wardbeck | wheeler | wilson | Detected |
|---|---|---|---|---|---|---|---|---|---|---|
| network_scans | none | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | gap |
| service_scans | 100901 | yes (15s) | yes (1s) | yes (1s) | yes (2s) | yes (1s) | yes (1s) | yes (1s) | yes (2s) | 8/8 |
| wpscan | 100902 | yes (5s) | yes (16s) | yes (11s) | yes (3s) | yes (8s) | yes (3s) | yes (5s) | yes (4s) | 8/8 |
| dirb | 100902 | yes (1s) | yes (1s) | yes (1s) | yes (2s) | yes (1s) | yes (1s) | yes (1s) | yes (1s) | 8/8 |
| webshell | 100905 | yes (4s) | yes (6s) | yes (4s) | yes (2s) | yes (3s) | yes (4s) | yes (3s) | yes (4s) | 8/8 |
| cracking | none | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | gap |
| reverse_shell | none | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | gap |
| privilege_escalation | 100903, 100904 | yes (11s) | yes (17s) | yes (19s) | yes (10s) | yes (12s) | yes (14s) | yes (15s) | yes (14s) | 8/8 |
| service_stop | 100906 | yes (2s) | yes (2s) | yes (1s) | yes (1s) | yes (1s) | yes (1s) | yes (1s) | yes (2s) | 8/8 |
| dnsteal | 100907 | see UC7 | see UC7 | see UC7 | see UC7 | see UC7 | see UC7 | see UC7 | see UC7 | per-line labels |
| false positives, rules 100901-100906 | outside all windows | 2 | 0 | 0 | 1 | 1 | 2 | 0 | 3 | 9 |
| 100907 alerts outside the dnsteal window | see UC7 | 222 | 403 | 323 | 217 | 7 | 178 | 305 | 323 | 1978 |

## False positives by rule (all scenarios)

| Rule | Use case | False positives |
|---|---|---|
| 100901 Network service scan against a server | UC1 | 1 |
| 100902 Web vulnerability scan or directory brute force | UC2/UC3 | 0 |
| 100903 First sudo by a user | UC4 | 7 |
| 100904 Service account switched user, then sudo to root | UC4 | 0 |
| 100905 PHP executed from the WordPress uploads directory | UC5 | 0 |
| 100906 Unknown systemd service stopped | UC6 | 1 |
| 100907 High-entropy DNS queries (possible DNS exfiltration) | UC7 | 1978 |

## UC7 DNS exfiltration against AIT per-line labels

The exfiltration queries in dnsmasq.log run for days, far outside AIT's 1-2 hour dnsteal window,
so the time-window table above cannot credit UC7. Scored per query against the AIT-LDSv2 line labels instead
(a query counts as suspicious when its longest label is at least 30 characters with entropy of at least 4.0 bits per character):

| Scenario | Labelled exfil queries | Flagged correctly | Missed | Benign flagged | Precision | Recall |
|---|---|---|---|---|---|---|
| fox | 14672 | 14631 | 41 | 105 | 0.993 | 0.997 |
| harrison | 23592 | 23293 | 299 | 146 | 0.994 | 0.987 |
| russellmitchell | 17693 | 17669 | 24 | 74 | 0.996 | 0.999 |
| santos | 12854 | 12831 | 23 | 127 | 0.990 | 0.998 |
| shaw | 0 | 0 | 0 | 161 | 0.000 | 0.000 |
| wardbeck | 15085 | 14761 | 324 | 97 | 0.993 | 0.979 |
| wheeler | 19185 | 18914 | 271 | 118 | 0.994 | 0.986 |
| wilson | 21230 | 20873 | 357 | 224 | 0.989 | 0.983 |

## Phases with no rule

- **network_scans**: ICMP/ARP host discovery reaches no host log the lab reads; only Suricata sees it.
- **cracking**: Password cracking runs offline on the attacker machine; no log on the victims.
- **reverse_shell**: Outbound shell from the web server leaves no auth, audit or web log line.

Baseline of known systemd units for 100906 (learned before each first attack phase): 22 units.
