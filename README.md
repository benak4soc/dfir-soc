# DFIR SOC lab

Wazuh detects the cases below. Shuffle receives those alerts and runs the playbook. The playbook asks MISP about the IP or file hash, then opens a case and an alert in DFIR-IRIS. The playbook does not disable accounts or isolate hosts. It records a recommended action for an analyst.

## Report

| Section | Document |
|---|---|
| Introduction | [docs/01-introduction.md](docs/01-introduction.md) |
| Problem statement | [docs/02-problem-statement.md](docs/02-problem-statement.md) |
| Methodology | [docs/03-methodology.md](docs/03-methodology.md) |
| Architecture | [docs/04-architecture.md](docs/04-architecture.md) |
| Implementation | [docs/05-implementation.md](docs/05-implementation.md) |
| Results | [docs/06-results.md](docs/06-results.md) |
| Conclusion | [docs/07-conclusion.md](docs/07-conclusion.md) |

The index of those sections is [PROJECT.md](PROJECT.md).

## Repository sections

| Section | Path | What is in it |
|---|---|---|
| Wazuh detection | [`wazuh/`](wazuh/) | Custom rules (`rules/`), decoders, home-country list and the Shuffle integration |
| Playbook (Shuffle orchestration) | [`src/dfir_soc/`](src/dfir_soc/) | `webhook.py` receives the alert, `playbook.py` decides, `clients.py` talks to MISP and DFIR-IRIS |
| MISP enrichment | [`misp/`](misp/) | Seed event for the EICAR test hash |
| AIT data set evaluation | [`ait/`](ait/) | DNS entropy check, raw-log fetcher, replay and scoring scripts, results |
| Lab stories | [`lab/`](lab/) | Synthetic log stories and Shuffle workflow setup |
| Tests | [`tests/`](tests/) | pytest checks for every use case |
| Report chapters | [`docs/`](docs/) | Markdown chapters and the course synopsis (`docs/synopsis/`) |
| Report and presentation | [`report/`](report/) | Final report (.docx), slide deck (.pptx), architecture diagram and the scripts that build them |
| Examiner demo | [`demo/`](demo/) | Demo script, sample alert and the step-by-step demo page |
| Architecture | [`architecture/`](architecture/) | Interactive architecture page and its build script |
| Deployment | `compose.yaml`, `compose.lab.yaml`, `.env.example` | Run the playbook container; copy `.env.example` to `.env` for keys (never commit `.env`) |

The login stories are synthetic `dfir-lab:` log lines. The file stories use the SHA-256 of the standard EICAR antivirus test file (`275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f`). The project does not store the EICAR file itself.

## Use cases

| Rule | What Wazuh reports |
|---|---|
| 100101 | Impossible travel: the same user succeeds from two countries within an hour, faster than 800 km/h |
| 100202 | Five or more failures for one account, then a success |
| 100301 | Failures from one IP, then a success from a different IP |
| 100401 | Failed VPN login, then a success from a new source |
| 100501 | Failed login, then a success from a country outside that user's home list |
| 100601 | EICAR test file executed |
| 100701 | EICAR test file written to disk |
| 100801 | EICAR test file copied to a persistence location such as Startup |

Home countries are in `wazuh/lists/home-countries.csv`.

## AIT data set use cases (100901-100907)

The AIT synopsis use cases run on the AIT Alert Data Set and AIT-LDSv2 raw logs: rule pack
`wazuh/rules/ait-rules.xml`, DNS entropy check `ait/dns_entropy.py`, scoring over all eight
scenarios `ait/score.py` (results in `ait/results.md`), live replay `ait/replay.py`, MISP seed
`ait/misp_seed.py`. See [ait/README.md](ait/README.md). The rules 100101-100801 above stay as
regression tests.

## Check the detections

```bash
cd dfir-soc
python -m pip install -r requirements.txt
python -m pytest
python lab/demo.py
```

`lab/demo.py` prints the log lines and the IRIS case id each story would open.

## Playbook webhook

Shuffle posts the Wazuh alert JSON to `POST /v1/playbook`. Copy `.env.example` to `.env` and set the IRIS and MISP values when those services are up. Leave them empty to plan the case without sending it.

```bash
docker compose up
```

The webhook listens on `http://127.0.0.1:8088`. `GET /health` returns `{"status":"ok"}`.

## Wire the four platforms

These are the current stable installs. Together they want about 16 GB of RAM, so use a larger machine than a 4 GB laptop.

**Wazuh 4.14.10**

```bash
git clone https://github.com/wazuh/wazuh-docker.git -b v4.14.10
cd wazuh-docker/single-node
docker compose up -d
```

Dashboard: `https://localhost`. After the manager is healthy, copy the lab content in and restart the manager:

```bash
docker compose cp ../../dfir-soc/wazuh/decoders/dfir-lab-decoder.xml wazuh.manager:/var/ossec/etc/decoders/dfir-lab-decoder.xml
docker compose cp ../../dfir-soc/wazuh/rules/dfir-lab-rules.xml wazuh.manager:/var/ossec/etc/rules/dfir-lab-rules.xml
docker compose exec wazuh.manager chown wazuh:wazuh /var/ossec/etc/decoders/dfir-lab-decoder.xml /var/ossec/etc/rules/dfir-lab-rules.xml
```

Append `wazuh/integration/shuffle.xml` inside the manager's `/var/ossec/etc/ossec.conf`, with the real Shuffle webhook URL, then restart the manager. Send a lab line from `python lab/demo.py` to the manager log collector, or paste one line into `wazuh-logtest`.

**Shuffle**

```bash
git clone https://github.com/Shuffle/Shuffle
cd Shuffle
docker compose up -d
```

Create one workflow from scratch:

1. Webhook trigger. Start it and copy the webhook URL into the Wazuh integration.
2. HTTP app, POST `http://playbook:8088/v1/playbook` (or `http://<host>:8088/v1/playbook` if Shuffle is on another Docker network). Body is the webhook execution, header `X-Lab-Token` from `.env`.
3. Save and start the workflow.

That HTTP call is the orchestration step: MISP lookup, then IRIS case and alert.

**DFIR-IRIS v2.4.29**

```bash
git clone https://github.com/dfir-iris/iris-web.git -b v2.4.29
cd iris-web
# Follow the repository README to create certificates and the .env file.
docker compose up -d
```

Create an API key under **My settings** (or preset `IRIS_ADM_API_KEY` in the IRIS `.env` before first start). Put it in `IRIS_API_KEY`. The playbook uses the v2.4 routes `POST /manage/cases/add` and `POST /alerts/add` (the `/api/v2/...` routes do not exist in 2.4.x). If IRIS rejects the classification, severity or alert status id, set `IRIS_CLASSIFICATION_ID`, `IRIS_SEVERITY_ID` and `IRIS_ALERT_STATUS_ID` to values from that instance (lab values: 18 unprivileged-account-compromise, 5 High, 2 New).

## Running all four on one Windows laptop (Docker Desktop)

What the lab build on Docker Desktop needed beyond the steps above:

- `.wslconfig`: `memory=12GB` and `kernelCommandLine = sysctl.vm.max_map_count=262144`. Shuffle OpenSearch heap set to 1g.
- Ports: Wazuh dashboard 443, IRIS `INTERFACE_HTTPS_PORT=8443`, MISP `NGINX_HTTP_PORT=8081` / `NGINX_HTTPS_PORT=8444`, Shuffle OpenSearch on host `127.0.0.1:9201` (Wazuh indexer owns 9200).
- MISP needs `ssl/cert.pem` and `ssl/key.pem` when `BASE_URL` is https.
- Shuffle: OpenSearch data on a named volume (a Windows bind mount gives AccessDenied), and `SHUFFLE_SWARM_CONFIG=run` commented out because swarm init fails on Docker Desktop.
- Playbook: `docker compose -f compose.yaml -f compose.lab.yaml up -d` joins the IRIS and MISP networks; set `IRIS_URL=https://iriswebapp_nginx:8443`, `MISP_URL=https://misp-nginx:8443` and `DFIR_TLS_VERIFY=0` for the self-signed certificates.
- Shuffle workflow: `python lab/shuffle_setup.py <shuffle_api_key>` creates it and prints the webhook URL. Connect the Wazuh manager to Shuffle's network (`docker network connect shuffle_shuffle single-node-wazuh.manager-1`) and use `http://shuffle-backend:5001/api/v1/hooks/webhook_<id>` as `hook_url`.
- Wazuh wraps the alert as `all_fields` when it posts to Shuffle, and nests decoder fields (`data.dfir.sha256`); the playbook handles both.

**MISP**

```bash
git clone https://github.com/MISP/misp-docker.git
cd misp-docker
docker compose up -d
```

Create an automation key. Set `MISP_URL` and `MISP_API_KEY`. Add the event in `misp/eicar-event.json` so an EICAR hash comes back as "EICAR antivirus test file". The playbook searches `POST /attributes/restSearch`.

## Log shape

```text
dfir-lab: action=login result=failure user=alice srcip=203.0.113.10 country=DE service=ssh sha256=- path=-
dfir-lab: action=file result=execute user=bob srcip=10.0.0.20 country=DE service=sysmon sha256=275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f path=temp/sample.com
```

`service` is `ssh`, `rdp`, `windows`, `vpn`, or `sysmon`. File results are `execute`, `create`, or `persist`.
