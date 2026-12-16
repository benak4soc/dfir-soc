export const NOTES_CSS = `
.notes{margin:40px auto 60px;max-width:960px;color:var(--anatomy-hi);font:15.5px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
.notes h2{font-size:22px;line-height:1.2;margin:34px 0 10px;font-weight:600}
.notes p,.notes li{color:var(--anatomy-hi);opacity:.86}
.notes ol{padding-left:1.3em}.notes li{margin:4px 0}
.notes code{font:13.5px ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}
.notes .stack{display:grid;gap:12px;margin-top:12px}
.notes .card{border:1px solid var(--anatomy-lo);border-radius:8px;padding:14px 16px}
.notes .card h3{margin:0 0 4px;font-size:16px}
.notes .card .tag{font:12.5px ui-monospace,monospace;opacity:.7}
.notes .card ul{margin:6px 0 0;padding-left:1.1em}
.notes pre{border:1px solid var(--anatomy-lo);border-radius:8px;padding:12px 14px;overflow-x:auto;font:13px/1.5 ui-monospace,monospace}
`;
const stacks = [
  ["Log sources", "the workstation and VPN gateway in the lab", "Not a container. In this lab the dfir-lab: lines come from python lab/demo.py (or wazuh-logtest), shaped like real SSH, RDP, VPN and Sysmon events. A real host would run the Wazuh agent and ship to the manager on port 1514.", []],
  ["single-node", "Wazuh 4.14.10 (wazuh-docker/single-node)", "The detection layer. Three containers:", [
    "<code>wazuh/wazuh-manager</code>: receives events (1514 agents, 1515 enrolment, 514 syslog, 55000 API), runs the dfir-lab decoder and rules 100101 to 100801, and the shuffle integration forwards only those eight ids.",
    "<code>wazuh/wazuh-indexer</code>: OpenSearch fork that stores every alert (9200). This is the hungriest container on the host.",
    "<code>wazuh/wazuh-dashboard</code>: the web UI on https://localhost (443)."]],
  ["shuffle", "Shuffle SOAR (Shuffle/Shuffle)", "The orchestration layer. The long-running containers are:", [
    "<code>shuffle-frontend</code> (UI, 3001/3443) and <code>shuffle-backend</code> (API and the webhook Wazuh calls, 5001).",
    "<code>shuffle-orborus</code>: watches the execution queue and starts a worker for each workflow run.",
    "<code>shuffle-opensearch</code>: Shuffle's own database.",
    "Per run, Orborus starts a <code>worker-&lt;execution-id&gt;</code> (shuffle-worker image), and the worker starts one app container per action: <code>Shuffle-Tools_1-2-0_…</code>, <code>email_1-3-0_…</code>, <code>shuffle-subflow_1-1-0_…</code> and <code>ShuffleHealthcheck_1-1-0_…</code> (all from the <code>frikky/shuffle</code> app images). Each exits when its step is done and stays behind as a stopped container. That is the ~50 stopped rows in your Docker Desktop list: they hold no state and use no CPU or RAM, only a little disk."]],
  ["dfir-soc", "this project (compose.yaml)", "One container, <code>python:3.12-slim</code>, running <code>python -m dfir_soc.webhook</code> with the repo mounted at /app. It listens on 127.0.0.1:8088: <code>POST /v1/playbook</code> takes the Wazuh alert JSON from Shuffle, checks the X-Lab-Token header, queries MISP and creates the IRIS case and alert. <code>GET /health</code> answers {\"status\":\"ok\"}.", []],
  ["misp-docker", "MISP (MISP/misp-docker)", "The threat-intel layer. Typically:", [
    "<code>misp-core</code>: the MISP web app and API, including <code>/attributes/restSearch</code> that the playbook calls. It held 145% CPU in your screenshot, which is normal right after start while its background jobs and feeds run.",
    "<code>misp-modules</code> (enrichment/expansion modules), <code>db</code> (MariaDB), <code>redis</code>/valkey (cache and job queue) and <code>mail</code> (Postfix).",
    "The half-filled status dot on misp-docker means not every container in that stack is running or healthy yet. Expand it in Docker Desktop to see which one."]],
  ["iris-web", "DFIR-IRIS v2.4.29 (dfir-iris/iris-web)", "The case-management layer:", [
    "<code>iriswebapp_app</code>: the web app and the <code>/api/v2/cases</code> and <code>/api/v2/alerts</code> endpoints.",
    "<code>iriswebapp_worker</code> (Celery background jobs), <code>iriswebapp_db</code> (PostgreSQL), <code>iriswebapp_nginx</code> (HTTPS on 443 inside the stack) and <code>rabbitmq</code> (job broker)."]],
  ["tenzir-node", "tenzir/tenzir, standalone", "Not part of this project: nothing in dfir-soc calls it. It is a data-pipeline node. Note that it publishes port 1514, the same port the Wazuh manager uses for agents, so if both run at once one of them will fail to bind. Leave it stopped or remove it.", []],
];
const card = ([name, what, text, items]) => `<div class="card"><h3>${name}</h3><div class="tag">${what}</div><p>${text}</p>${items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>` : ""}</div>`;
export const NOTES = `<section class="notes">
<h2>How an alert travels</h2>
<ol>
<li><b>Log source.</b> A dfir-lab: line describes a login (ssh, rdp, windows, vpn) or a file event (sysmon) with user, source IP, country, SHA-256 and path.</li>
<li><b>Wazuh manager.</b> The decoder <code>dfir-lab-fields</code> splits the line into fields. Base rules 100010 to 100021 and 100600 tag single events; the correlation rules (frequency and timeframe, plus the home-countries list) raise the eight use cases at level 10 to 13. The alert is stored in the indexer and shown on the dashboard.</li>
<li><b>Integration.</b> <code>shuffle.xml</code> in ossec.conf posts the alert JSON to the Shuffle webhook, but only for rule ids 100101, 100202, 100301, 100401, 100501, 100601, 100701 and 100801.</li>
<li><b>Shuffle workflow.</b> The webhook trigger starts a run. Orborus spawns a worker, and the HTTP action posts the alert to <code>http://playbook:8088/v1/playbook</code> (or the host's 8088) with the X-Lab-Token header.</li>
<li><b>Playbook.</b> It reads rule.id, the user and the indicators, then calls MISP <code>/attributes/restSearch</code> for the source IP and any SHA-256. The EICAR hash comes back as a hit ("EICAR antivirus test file") once <code>misp/eicar-event.json</code> is imported; the lab IPs come back as no match.</li>
<li><b>DFIR-IRIS.</b> The playbook creates a case named <code>DFIR-&lt;rule id&gt;-&lt;user&gt;</code> and an alert that keeps the original Wazuh JSON and the MISP result, with the recommended action written in. Containment stays with the analyst; nothing is blocked automatically.</li>
</ol>
<h2>The Docker stacks</h2>
<div class="stack">${stacks.map(card).join("")}</div>
<h2>Housekeeping</h2>
<p>The stopped Shuffle worker and app containers are safe to remove; Shuffle creates fresh ones on the next run. To remove every stopped container on the host (this also removes any other stopped container you may want to keep, such as tenzir-node):</p>
<pre>docker container prune</pre>
<p>To remove only Shuffle's leftovers (PowerShell):</p>
<pre>foreach ($n in "Shuffle-Tools","email_","shuffle-subflow","ShuffleHealthcheck","worker-") {
  docker ps -aq --filter status=exited --filter "name=$n" | % { docker rm $_ }
}</pre>
<p>Memory: your containers use about 7.8 of 11.4 GB. The README suggests about 16 GB for all four platforms, because three of them carry a search or database engine (Wazuh indexer, Shuffle's OpenSearch, MISP's MariaDB). If things get slow, give Docker Desktop more memory in .wslconfig, or stop the stack you are not using.</p>
</section>`;
