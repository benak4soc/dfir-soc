const fs=require('fs');
const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,ShadingType,AlignmentType,HeadingLevel,ImageRun,PageBreak,LevelFormat,BorderStyle,TableOfContents,Footer,PageNumber,Header}=require('docx');
const NAVY='1E3A5F',TEAL='0F766E',GREY='F1F5F9';
const CW=9026; // A4 width minus 1in margins
const P=(t,o={})=>new Paragraph({spacing:{after:120,line:276},...o,children:runs(t)});
function runs(t){ if(Array.isArray(t)) return t.map(x=>typeof x==='string'?new TextRun(x):new TextRun(x)); 
  // **bold** and `code`
  const out=[]; const re=/(\*\*[^*]+\*\*|`[^`]+`)/g; let i=0,m;
  while((m=re.exec(t))){ if(m.index>i) out.push(new TextRun(t.slice(i,m.index)));
    const s=m[0]; if(s[0]==='*') out.push(new TextRun({text:s.slice(2,-2),bold:true})); else out.push(new TextRun({text:s.slice(1,-1),font:'Consolas',size:20,color:'0F172A'}));
    i=m.index+s.length;} if(i<t.length) out.push(new TextRun(t.slice(i))); return out;}
const H1=t=>new Paragraph({heading:HeadingLevel.HEADING_1,children:[new TextRun(t)]});
const H2=t=>new Paragraph({heading:HeadingLevel.HEADING_2,children:[new TextRun(t)]});
const B=(t,lvl=0)=>new Paragraph({numbering:{reference:'bul',level:lvl},spacing:{after:60},children:runs(t)});
const N=(t,ref='num')=>new Paragraph({numbering:{reference:ref,level:0},spacing:{after:60},children:Array.isArray(t)?[new TextRun(t[0]),...runs(t[1])]:runs(t)});
const Plain=t=>new Paragraph({spacing:{before:360,after:160},children:[new TextRun({text:t,bold:true,size:32,color:NAVY})]});
const Cap=t=>new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:60,after:200},children:[new TextRun({text:t,italics:true,size:19,color:'475569'})]});
const Code=lines=>lines.map((l,i)=>new Paragraph({shading:{type:ShadingType.CLEAR,fill:GREY,color:'auto'},spacing:{after:i===lines.length-1?160:0},children:[new TextRun({text:l,font:'Consolas',size:17})]}));
const Shot=t=>new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:120,after:60},border:{top:{style:BorderStyle.DASHED,size:6,color:'B45309'},bottom:{style:BorderStyle.DASHED,size:6,color:'B45309'},left:{style:BorderStyle.DASHED,size:6,color:'B45309'},right:{style:BorderStyle.DASHED,size:6,color:'B45309'}},shading:{type:ShadingType.CLEAR,fill:'FEF3C7',color:'auto'},children:[new TextRun({text:'[SCREENSHOT TO ADD] ',bold:true,color:'B45309'}),new TextRun({text:t,color:'78350F'})]});
const bd={style:BorderStyle.SINGLE,size:4,color:'CBD5E1'};
function T(rows,widths,opts={}){ const tot=widths.reduce((a,b)=>a+b,0); const w=widths.map(x=>Math.round(x/tot*CW)); w[w.length-1]+=CW-w.reduce((a,b)=>a+b,0);
  const sz=opts.size||18;
  return new Table({width:{size:CW,type:WidthType.DXA},columnWidths:w,rows:rows.map((r,ri)=>new TableRow({tableHeader:ri===0,children:r.map((c,ci)=>new TableCell({width:{size:w[ci],type:WidthType.DXA},borders:{top:bd,bottom:bd,left:bd,right:bd},margins:{top:50,bottom:50,left:90,right:90},
    shading:ri===0?{type:ShadingType.CLEAR,fill:NAVY,color:'auto'}:(ri%2===0?{type:ShadingType.CLEAR,fill:'F8FAFC',color:'auto'}:undefined),
    children:[new Paragraph({children:ri===0?[new TextRun({text:String(c),bold:true,color:'FFFFFF',size:sz})]:runs(String(c)).map(r=>{r.root&&0;return r;}).length?String(c).split('\n').length>0?[...runsSized(String(c),sz)]:[]:[]})]}))}))});}
function runsSized(t,sz){ const out=[]; const re=/(\*\*[^*]+\*\*|`[^`]+`)/g; let i=0,m;
  while((m=re.exec(t))){ if(m.index>i) out.push(new TextRun({text:t.slice(i,m.index),size:sz}));
    const s=m[0]; if(s[0]==='*') out.push(new TextRun({text:s.slice(2,-2),bold:true,size:sz})); else out.push(new TextRun({text:s.slice(1,-1),font:'Consolas',size:sz-2}));
    i=m.index+s.length;} if(i<t.length) out.push(new TextRun({text:t.slice(i),size:sz})); return out;}
const sp=()=>new Paragraph({spacing:{after:80},children:[]});

const img=fs.readFileSync('architecture.png');
const c=[];
// Title page
c.push(new Paragraph({spacing:{before:1800,after:200},alignment:AlignmentType.CENTER,children:[new TextRun({text:'DFIR COURSE PROJECT REPORT',bold:true,size:24,color:TEAL,characterSpacing:40})]}));
c.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:300},children:[new TextRun({text:'End-to-End Digital Forensics and Incident Response:',bold:true,size:40,color:NAVY})]}));
c.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:600},children:[new TextRun({text:'Detecting and Investigating Multi-Step Attacks from the AIT Alert Data Set using Wazuh, Shuffle, MISP and DFIR-IRIS',size:30,color:'334155'})]}));
for (const [k,v] of [['Course','IMDR, HDBW'],['Team','3'],['Team members','Benak Patel, Murat Can'],['Date','December 2026'],['Submitted to','[ADD: lecturer name]']]) c.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:80},children:[new TextRun({text:k+': ',bold:true,size:24}),new TextRun({text:v,size:24,highlight:v.startsWith('[')?'yellow':undefined})]}));
c.push(new Paragraph({children:[new PageBreak()]}));
// Abstract
c.push(Plain('Abstract'));
c.push(P('This project built an open-source DFIR laboratory from Wazuh, Shuffle, MISP and DFIR-IRIS and measured it against a public, labelled third-party dataset, the AIT Alert Data Set (AIT-ADS) with the raw AIT Log Data Set V2 (AIT-LDSv2). Each of the dataset\'s eight simulated company networks is attacked in the same ten phases, from scanning to DNS exfiltration. A custom Wazuh rule pack (rules 100901 to 100908) and a Python DNS entropy check were written for the phases that leave a trace in host and web server logs.'));
c.push(P('Scored offline against the phase labels, the six rule-covered phases (service scan, WordPress scan, directory brute force, web shell, privilege escalation and service stop) were detected in **all eight scenarios**, with the first alert between 1 and 19 seconds after the phase started and **9 false positives** in total across all scenarios. The DNS exfiltration check reached a precision of 0.989 to 0.996 and a recall of 0.979 to 0.999 against the per-query labels in the seven scenarios that contain exfiltration. A live replay of the harrison scenario (417,468 log lines) through Wazuh, Shuffle, MISP and DFIR-IRIS opened one enriched IRIS case per rule and source. Three phases (network scans, offline password cracking and the reverse shell) leave no trace in the logs the lab reads; they are reported as detection gaps.'));
c.push(new Paragraph({children:[new PageBreak()]}));
c.push(Plain('Contents'));
c.push(new TableOfContents('Contents',{hyperlink:true,headingStyleRange:'1-2'}));
c.push(new Paragraph({children:[new TextRun({text:'(In Word: right-click the table and choose Update Field to refresh page numbers.)',italics:true,size:18,color:'64748B'})]}));
c.push(new Paragraph({children:[new PageBreak()]}));

// 1
c.push(H1('1. Introduction'));
c.push(P('Modern intrusions rarely consist of a single event. An attacker moves through a chain of steps: reconnaissance, exploitation of a public-facing service, credential theft, privilege escalation and finally data exfiltration. Each step leaves only a small trace, often in a different log source, so a Security Operations Centre (SOC) depends on a SIEM to collect and correlate events, a SOAR platform to automate the response, a threat intelligence platform for context and a case management system to document the investigation.'));
c.push(P('This project integrates four open-source platforms into one DFIR workflow and evaluates it on a public dataset rather than only on events the authors generated themselves.'));
c.push(T([['System','Role in the lab'],['Wazuh 4.14','Collects the replayed logs, decodes them and raises alerts from the custom rule pack'],['Shuffle','SOAR: receives the alert by webhook and calls the response playbook'],['MISP','Threat intelligence: says whether the source address or domain is a known indicator'],['DFIR-IRIS 2.4.29','Case management: stores the case, the evidence and the recommended action for the DFIR report']],[1,3]));
c.push(sp());
c.push(P('The lab follows the detection, enrichment and case management pipeline of the reference paper (Ishfaq, 2025), with Shuffle and DFIR-IRIS in place of Cortex and TheHive, and extends it with an evaluation on the AIT Alert Data Set (Landauer, Skopik and Wurzenberger, 2024).'));
// 2
c.push(H1('2. Problem Statement'));
c.push(P('A burst of HTTP 404 responses, a PHP request to an upload directory, a user switching accounts with `su`, a stopped system service and unusually long DNS queries can each look harmless on their own. In sequence on the same host they describe a complete web-to-root intrusion followed by data exfiltration.'));
c.push(P('Course laboratories usually test detections only on self-generated events. That makes detection rates easy to overstate and false-positive behaviour impossible to measure. This project addresses that gap by building the detection and response workflow and then measuring it against the labels of a third-party dataset that also contains days of benign background activity.'));
// 3
c.push(H1('3. Aim and Objectives'));
c.push(P('**Aim:** design, implement and evaluate an integrated open-source DFIR laboratory that detects the phases of a multi-step attack in the AIT Alert Data Set, automates enrichment and case creation, and measures detection quality against the dataset labels.'));
c.push(T([['#','Objective','Outcome'],
 ['1','Process AIT-ADS and its phase labels for automated testing','Done: `score.py` reads `labels.csv`, the AIT-ADS Wazuh alerts and the raw logs of all eight scenarios'],
 ['2','Wazuh detection and correlation rules mapped to MITRE ATT&CK','Done: rules 100901 to 100908 in `ait-rules.xml`, each checked in `wazuh-logtest`'],
 ['3','Replay at least one AIT scenario through a Wazuh manager','Done: harrison, 417,468 lines in 843 s at 10x speed'],
 ['4','Integrate Wazuh alerts with Shuffle','Done: the `shuffle` integration forwards rules 100901 to 100907'],
 ['5','MISP enrichment and structured DFIR-IRIS cases','Done: one IRIS case per rule and source, with evidence, MITRE technique, MISP result and recommended action'],
 ['6','Evaluate per-phase detection and false positives; document gaps','Done: Section 8 and Section 9']],[0.4,3,4]));
// 4
c.push(H1('4. Dataset'));
c.push(P('The AIT Alert Data Set contains Wazuh alerts (including Suricata alerts forwarded through Wazuh) and AMiner anomaly alerts, produced by replaying the AIT Log Data Set V2. It covers eight scenarios (fox, harrison, russellmitchell, santos, shaw, wardbeck, wheeler and wilson), each spanning four to six days on a simulated company network with a WordPress intranet server, mail servers, a DNS server and user hosts. `labels.csv` defines a time window for each attack phase; alerts outside every window count as false positives.'));
c.push(T([['What','Source','Size used'],['AIT-ADS: stock Wazuh and AMiner alerts, `labels.csv` phase windows','Zenodo record 8263181','92 MB'],['Selected AIT-LDSv2 raw logs: intranet Apache access logs, auth.log and audit.log of every host, dnsmasq.log with its line labels, attacker attacks.log','Zenodo record 5789064','about 700 MB of 125 GB']],[4,2,1.4]));
c.push(sp());
c.push(P('The full AIT-LDSv2 archives are 7 to 25 GB per scenario. `fetch_raw.py` reads only the needed members out of each zip with HTTP range requests (`remotezip.py`), so the archives were never downloaded in full.'));
c.push(Cap('Table: The ten attack phases of every AIT scenario'));
c.push(T([['#','Phase','Attacker activity','MITRE ATT&CK'],
 ['1','network_scans','Host discovery with nmap','T1046'],['2','service_scans','nmap service and version scan of the servers','T1046'],['3','wpscan','WordPress vulnerability scan','T1595.002'],['4','dirb','Web directory brute force','T1595.003'],['5','webshell','Upload of a PHP web shell through a vulnerable plugin, then commands','T1190, T1505.003'],['6','cracking','Offline cracking of stolen password hashes','T1110.002'],['7','reverse_shell','Reverse shell opened from the web shell','T1059.004'],['8','privilege_escalation','su to a user with the cracked password, then sudo','T1078.003, T1548.003'],['9','service_stop','A system service is stopped before exfiltration','T1489'],['10','dnsteal','Data exfiltrated inside DNS queries','T1048.003']],[0.4,1.8,4,1.8]));
// 5
c.push(H1('5. Methodology'));
for (const [h,t] of [
 ['Laboratory and dataset setup.','Wazuh, Shuffle, MISP and DFIR-IRIS were deployed with Docker on a 16 GB Windows laptop through WSL2. The needed AIT-ADS and AIT-LDSv2 files were fetched for all eight scenarios.'],
 ['Offline scoring.','`src/dfir_soc/ait.py` holds a Python twin of every Wazuh rule. `score.py` runs them over the eight scenarios: UC1 to UC4 over the stock AIT-ADS Wazuh alerts, UC5 to UC7 over the raw logs. For every phase it reports whether it was detected, the delay from phase start to the first alert, and false positives (one per rule and source per 10 minutes, outside every labelled window). A pytest suite checks the same results.'],
 ['Detection engineering.','Rules 100901 to 100908 were written on top of the stock Wazuh ruleset, tagged with MITRE ATT&CK, and each was checked in `wazuh-logtest` with a real harrison log line. Rules were tuned on false positives found in scoring (Section 9).'],
 ['Live replay.','`replay.py` writes the 2 h 20 min harrison attack window into `/var/log/ait/` inside the manager with the original time stamps, at 10x speed, so Wazuh frequency and timeframe correlation stays valid.'],
 ['SOAR, threat intelligence and case management.','Wazuh forwards the custom rules to a Shuffle webhook. The workflow calls the playbook, which looks the source up in MISP and opens a DFIR-IRIS case and alert.'],
 ['Evaluation.','Per scenario and phase: detected or not, delay, false positives. For the replay: alerts, enrichment result and IRIS case per rule.']]) c.push(N([{text:h+' ',bold:true},t]));
// 6
c.push(H1('6. Architecture'));
c.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:120},children:[new ImageRun({type:'png',data:img,transformation:{width:600,height:308},altText:{title:'Architecture',description:'Lab architecture: AIT logs, Wazuh, Shuffle, playbook, MISP, IRIS',name:'arch'}})]}));
c.push(Cap('Figure 1: Lab architecture and data flow'));
c.push(P('`replay.py` writes the harrison Apache access log, auth.log and audit.log into `/var/log/ait/` inside the Wazuh manager container. `dns_entropy.py` reads dnsmasq.log and writes one `dfir-dnsexfil:` finding line per suspicious source into `dnsexfil.log`. The manager reads all four files through `localfile` entries (`wazuh/replay-localfiles.xml`), decodes them with the stock decoders plus `ait-decoders.xml`, and applies `ait-rules.xml`. Alerts are stored in the indexer and shown on the dashboard.'));
c.push(P('The `shuffle` integration forwards only the custom rule ids to the Shuffle webhook. The Shuffle workflow posts the alert JSON to the playbook (`POST /v1/playbook` on port 8088, protected by an `X-Lab-Token` header). The playbook searches MISP (`POST /attributes/restSearch`) for the source address or domain and creates the IRIS case and alert (`POST /api/v2/cases`, `POST /api/v2/alerts`). It opens at most one case per rule and source per hour, so a scan does not open hundreds of cases.'));
c.push(P('Containment stays with the analyst. The playbook writes a recommended action on the case; it never blocks an address, isolates a host or changes an account.'));
// 7
c.push(H1('7. Implementation'));
c.push(H2('7.1 Detection rules'));
c.push(T([['Rule','UC','Phase','Logic','MITRE'],
 ['100901','UC1','service_scans','Child of stock sshd 5706 or web 31100/31101: sshd banner grab, Nmap NSE user agent, Suricata ET SCAN; ignore 300 s','T1046'],
 ['100902','UC2, UC3','wpscan, dirb','Child of stock 31151 (many 4xx from one source); ignore 600 s, because dirb alone causes about 29,000 31151 alerts','T1595.002, T1595.003'],
 ['100908','helper','','PAM su session opened by a service account (uid 1 to 999, e.g. www-data); level 3, not forwarded',''],
 ['100903','UC4','privilege_escalation','Child of 5403: the first sudo by a user','T1548.003'],
 ['100904','UC4','privilege_escalation','sudo to root (5402/5403) within 600 s after 100908 on the same host','T1078.003, T1548.003'],
 ['100905','UC5','webshell','A .php/.phtml/.phar under /wp-content/uploads/ answered 2xx; WordPress thumbnails (`-225x300.php`) excluded','T1190, T1505.003'],
 ['100906','UC6','service_stop','auditd SERVICE_STOP (80700) for a unit outside the learned baseline','T1489'],
 ['100907','UC7','dnsteal','Finding line written by `dns_entropy.py`','T1048.003']],[0.8,0.8,1.3,4.5,1.3],{size:17}));
c.push(sp());
c.push(P('Example: the web shell rule uses a negative look-ahead so that resized thumbnails of the uploaded file, which ordinary users load from the media library, do not fire it.'));
c.push(...Code(['<rule id="100905" level="12">','  <if_sid>31100, 31108</if_sid>','  <url type="pcre2">(?i)^/wp-content/uploads/(?!.*-\\d+x\\d+\\.php).*\\.(php\\d?|phtml|phar)(\\?|$)</url>','  <id>^2</id>','  <description>AIT UC5: PHP file executed from the WordPress uploads directory (web shell)</description>','  <mitre><id>T1190</id><id>T1505.003</id></mitre>','</rule>']));
c.push(H2('7.2 DNS exfiltration check (UC7)'));
c.push(P('`dns_entropy.py` flags a query when its longest label has at least 30 characters and at least 4.0 bits of Shannon entropy per character. Five suspicious queries from one source within 10 minutes produce one `dfir-dnsexfil:` line, which Wazuh decodes and rule 100907 alerts on.'));
c.push(...Code(['python ait/dns_entropy.py /var/log/dnsmasq.log --follow --out /var/log/ait/dnsexfil.log']));
c.push(H2('7.3 Playbook and case content'));
c.push(P('`src/dfir_soc/playbook.py` turns a Wazuh alert into an IRIS case named `DFIR-<rule>-<source>`. The case holds the evidence (log file, URL, raw line), the MITRE technique, the MISP result and a recommended action:'));
c.push(T([['Rule','Recommended action written on the case'],
 ['100901','Block the scanning source at the firewall if it is not an approved scanner, and watch it for follow-up web attacks.'],
 ['100902','Block the source at the web server or WAF, check which scanned paths returned 200, and patch the WordPress plugins it probed.'],
 ['100903','Confirm with the owner that this account is meant to use sudo; if not, lock it and review the commands in auth.log.'],
 ['100904','Treat the web server as compromised: isolate it, reset the switched-to account, and collect the shell history and web logs.'],
 ['100905','Take the web server offline or block the source, preserve and remove the PHP file from wp-content/uploads, then hunt for the upload request.'],
 ['100906','Find who stopped the unit (auditd and journal), restore the service, and check the host for other attacker activity.'],
 ['100907','Block the destination domain at the DNS resolver, isolate the querying host, and identify which files the query names leak.']],[0.8,6]));
c.push(sp());
c.push(P('MISP was seeded by `misp_seed.py` with one event holding the eight scenario attacker addresses and the harrison exfiltration domain.'));
c.push(H2('7.4 Repository layout'));
c.push(T([['Path','Purpose'],
 ['`wazuh/rules/ait-rules.xml`, `wazuh/decoders/ait-decoders.xml`','Rule pack and decoder'],
 ['`wazuh/replay-localfiles.xml`, `wazuh/integration/shuffle.xml`','Log sources and Shuffle forwarding'],
 ['`ait/fetch_raw.py`, `ait/remotezip.py`','Partial download of the AIT-LDSv2 archives'],
 ['`ait/score.py`, `src/dfir_soc/ait.py`','Offline scoring and Python twins of the rules'],
 ['`ait/replay.py`, `ait/dns_entropy.py`, `ait/misp_seed.py`','Live replay, DNS check, MISP seeding'],
 ['`src/dfir_soc/playbook.py`, `webhook.py`, `clients.py`','Playbook, webhook service, IRIS and MISP API clients'],
 ['`tests/test_ait.py`, `tests/test_usecases.py`','pytest suite'],
 ['`compose.yaml`, `compose.lab.yaml`','Playbook container and its network links to IRIS and MISP']],[3,3]));
// 8
c.push(new Paragraph({children:[new PageBreak()]}));
c.push(H1('8. Results'));
c.push(H2('8.1 Per-phase detection over all eight scenarios'));
c.push(P('Each cell shows whether the phase was detected and the delay from phase start to the first alert.'));
const sc=['fox','harr.','russ.','santos','shaw','ward.','wheel.','wilson'];
c.push(T([['Phase','Rules',...sc,'Result'],
 ['service_scans','100901','15s','1s','1s','2s','1s','1s','1s','2s','8/8'],
 ['wpscan','100902','5s','16s','11s','3s','8s','3s','5s','4s','8/8'],
 ['dirb','100902','1s','1s','1s','2s','1s','1s','1s','1s','8/8'],
 ['webshell','100905','4s','6s','4s','2s','3s','4s','3s','4s','8/8'],
 ['privilege_escalation','100903, 100904','11s','17s','19s','10s','12s','14s','15s','14s','8/8'],
 ['service_stop','100906','2s','2s','1s','1s','1s','1s','1s','2s','8/8'],
 ['dnsteal','100907','see 8.3','','','','','','','','per-query labels'],
 ['network_scans, cracking, reverse_shell','none','','','','','','','','','gap'],
 ['False positives (100901 to 100906)','','2','0','0','1','1','2','0','3','9']],[2.2,1.3,0.8,0.9,0.95,0.8,0.7,0.95,0.85,0.8,1.1],{size:16}));
c.push(Cap('Table: Detection and delay per phase and scenario (score.py). harr. = harrison, russ. = russellmitchell, ward. = wardbeck, wheel. = wheeler'));
c.push(H2('8.2 False positives by rule'));
c.push(T([['Rule','Use case','False positives (all scenarios)'],['100901 service scan','UC1','1'],['100902 web scan / directory brute force','UC2, UC3','0'],['100903 first sudo by a user','UC4','7'],['100904 service account su, then sudo to root','UC4','0'],['100905 PHP executed from WordPress uploads','UC5','0'],['100906 unknown systemd service stopped','UC6','1'],['100907 high-entropy DNS queries','UC7','1,978 outside the dnsteal time window (see 8.3)']],[3,1,2.6]));
c.push(sp());
c.push(P('The seven 100903 alerts are administrators\' first sudo outside the attack, which is expected for a "first time" rule. The baseline for 100906 holds 22 systemd units learned before each scenario\'s first attack phase.'));
c.push(H2('8.3 UC7 DNS exfiltration against the per-query labels'));
c.push(P('The exfiltration queries in dnsmasq.log run for days, far outside AIT\'s 1 to 2 hour dnsteal window, so the time-window scoring cannot credit UC7 and counts most of its alerts as false positives. Scored per query against the AIT-LDSv2 line labels instead:'));
c.push(T([['Scenario','Labelled exfil queries','Flagged correctly','Missed','Benign flagged','Precision','Recall'],
 ['fox','14,672','14,631','41','105','0.993','0.997'],['harrison','23,592','23,293','299','146','0.994','0.987'],['russellmitchell','17,693','17,669','24','74','0.996','0.999'],['santos','12,854','12,831','23','127','0.990','0.998'],['shaw','0','0','0','161','n/a','n/a'],['wardbeck','15,085','14,761','324','97','0.993','0.979'],['wheeler','19,185','18,914','271','118','0.994','0.986'],['wilson','21,230','20,873','357','224','0.989','0.983']],[1.6,1.4,1.3,0.8,1.1,0.9,0.9],{size:17}));
c.push(sp());
c.push(P('shaw contains no exfiltration in its DNS log, so its 161 flagged queries are all false positives.'));
c.push(H2('8.4 Live replay of harrison through the full pipeline (UC8)'));
c.push(P('417,468 log lines (2 h 20 min) were replayed in 843 s at 10x speed on 16 December 2026. The alerts Wazuh raised and the cases the playbook opened:'));
c.push(T([['Rule','Alerts','IRIS case','MISP result'],
 ['100901 service scan','1','DFIR-100901-10.237.1.238','hit: harrison attacker'],
 ['100902 web scan / dirb','1 (whole scan inside one 600 s ignore window)','DFIR-100902-10.237.1.238','hit'],
 ['100905 web shell','15','DFIR-100905-10.237.1.238','hit'],
 ['100908 helper, su by www-data','1','none (level 3, not forwarded)',''],
 ['100904 su then sudo to root','4','DFIR-100904-jward','no IP in sudo lines'],
 ['100906 unknown unit `autem` stopped','1','DFIR-100906-autem','no indicator'],
 ['100907 DNS exfiltration','10','DFIR-100907-192.168.131.109','hit on greer.biz']],[2.4,2,2.6,1.8],{size:17}));
c.push(sp());
c.push(P('The 15 web shell alerts and 10 DNS alerts each became a single IRIS case through the playbook\'s de-duplication. Rule 100903 did not fire in the replay because jward\'s first sudo is the same event that 100904 claims (100904 is checked first and is more specific); in the offline scoring both count.'));
c.push(Shot('Wazuh dashboard, Threat Hunting view filtered on rule.id 100901 to 100907 after the harrison replay'));
c.push(Cap('Figure 2: Custom rule alerts in the Wazuh dashboard'));
c.push(Shot('Shuffle workflow: webhook trigger and HTTP node to the playbook, with a successful execution'));
c.push(Cap('Figure 3: Shuffle workflow'));
c.push(Shot('MISP event with the eight scenario attacker addresses and greer.biz'));
c.push(Cap('Figure 4: MISP indicators used for enrichment'));
c.push(Shot('DFIR-IRIS case list showing the DFIR-1009xx cases'));
c.push(Cap('Figure 5: Cases opened by the playbook'));
c.push(Shot('DFIR-IRIS case DFIR-100905-10.237.1.238: description with evidence, MITRE, MISP result and recommended action'));
c.push(Cap('Figure 6: Content of the web shell case'));
c.push(H2('8.5 Automated tests'));
c.push(P('The full pytest run with `AIT_DATA` set, covering the rule unit tests, the eight-scenario AIT tests and the earlier lab use cases, reported **33 passed** in 5 min 37 s.'));
c.push(...Code(['set AIT_DATA=<ait_root>','python -m pytest','.................................   [100%]','33 passed in 336.78s (0:05:36)']));
// 9
c.push(H1('9. Detection Gaps and Limitations'));
for (const t of [
 '**network_scans:** ICMP/ARP host discovery leaves no line in any host log the lab reads. Only network sensors see it; the stock Suricata alerts in AIT-ADS do.',
 '**cracking:** the password hash is cracked offline on the attacker\'s machine. There is nothing to log on the victim network.',
 '**reverse_shell:** the outbound connection from the web server writes no web, auth or audit line. It would need process or network telemetry (auditd execve or connect rules, Sysmon for Linux, Zeek) that AIT did not record.',
 '**dnsteal time window:** AIT labels dnsteal with a 1 to 2 hour window, but the per-line labels mark exfiltration queries over several days. Scored against the window, UC7 looks like 0/8 with 1,978 false positives; against the line labels it reaches 0.99 precision. The line labels are the fair measure.',
 '**Thumbnail false positives (fixed):** 100905 first matched WordPress thumbnails of the uploaded shell (`name-225x300.php`): 43 false positives, 23 of them in wilson. Excluding that file name pattern brought it to 0 without losing a detection.',
 '**100903 by design:** a "first sudo" rule also fires for administrators\' genuine first sudo (7 alerts over all scenarios).',
 '**Replay, not live traffic:** only harrison was replayed live, at 10x speed. The other seven scenarios were scored with the Python twins of the rules, not inside a Wazuh manager.',
 '**Thresholds tuned on the same data:** the rule thresholds and the DNS cut-offs were set while looking at AIT data, so the scores are optimistic for unseen networks.']) c.push(B(t));
// 10
c.push(H1('10. Comparison with the Reference Architecture'));
c.push(T([['Aspect','Ishfaq (2025)','This project'],
 ['Detection','Wazuh agents, manager correlation rules','Wazuh manager reading replayed AIT web, auth, audit and DNS logs; rule pack 100901 to 100908 and a DNS entropy check'],
 ['Forwarding','Alerts at level 7 or higher','Only the custom rule ids, through a Shuffle webhook'],
 ['Orchestration','Python (thehive4py) with Cortex analyzers','Shuffle workflow calling the playbook webhook'],
 ['Threat intelligence','MISP lookup of IPs, hashes, URLs, domains','MISP attribute search for attacker addresses and the exfiltration domain'],
 ['Case management','TheHive case with observables','DFIR-IRIS case and alert with evidence, MITRE technique, MISP result and recommended action'],
 ['Evaluation','Self-simulated events; more than 95% detected','Third-party labelled dataset, 8 scenarios: 6 of 10 phases detected 8/8, 9 false positives, gaps documented']],[1.4,2.4,3.6]));
// 11
c.push(H1('11. Conclusion and Future Work'));
c.push(P('The lab shows a working, measured DFIR pipeline on a realistic multi-step attack. Every phase that leaves a trace in web, authentication, audit or DNS logs was detected in all eight AIT scenarios within seconds of its start, with a small number of false positives. The live harrison replay showed the full path from a log line to an enriched DFIR-IRIS case with a recommended action, and the de-duplication kept the case count to one per rule and source. Equally important, the evaluation shows what host log rules cannot see: host discovery, offline cracking and the reverse shell.'));
c.push(P('Future work:'));
for (const t of ['Add process and network telemetry (auditd execve/connect rules or Zeek) to close the reverse shell gap.','Replay the remaining seven scenarios live through Wazuh instead of the Python twins.','Validate the thresholds on a dataset not used for tuning.','Let the analyst approve containment from the IRIS case through a second Shuffle workflow.']) c.push(B(t));
// Work distribution
c.push(H1('12. Work Distribution'));
c.push(T([['Work area','Benak Patel','Murat Can'],
 ['Infrastructure','Wazuh manager, log sources, harrison replay','AIT-ADS and AIT-LDSv2 download and processing'],
 ['Detection rules','UC1 (100901), UC4 (100903, 100904), UC6 (100906)','UC2/UC3 (100902), UC5 (100905), UC7 DNS entropy'],
 ['Testing','wazuh-logtest validation, live replay checks','pytest scoring suite, false-positive counts'],
 ['Integration','UC8: Shuffle workflow and DFIR-IRIS cases','MISP event, playbook recommendations'],
 ['Documentation','Introduction, methodology, architecture, demo','Dataset, results, limitations']],[1.4,2.6,2.6]));
c.push(new Paragraph({spacing:{before:80},children:[new TextRun({text:'[CHECK: adjust this table if the actual split of work differed from the synopsis plan.]',highlight:'yellow',size:18})]}));
// References
c.push(H1('References'));
for (const t of ['M. Ishfaq, "An Open-Source SOC Architecture for Automated Detection and Threat Intelligence," International Journal of Computing and Data Science, vol. 1, no. 2, pp. 1-8, 2025. DOI: 10.71317/IJCDS.001.02.0540.',
 'M. Landauer, F. Skopik and M. Wurzenberger, "Introducing a New Alert Data Set for Multi-Step Attack Analysis," Proceedings of the 17th Cyber Security Experimentation and Test Workshop (CSET), 2024. https://github.com/ait-aecid/alert-data-set',
 'AIT Alert Data Set, Zenodo record 8263181. AIT Log Data Set V2, Zenodo record 5789064.',
 'Wazuh 4.14 documentation, https://documentation.wazuh.com; Shuffle, https://shuffler.io; MISP, https://www.misp-project.org; DFIR-IRIS, https://dfir-iris.org.',
 'MITRE ATT&CK, https://attack.mitre.org']) c.push(N(t,'ref'));
// Appendix
c.push(new Paragraph({children:[new PageBreak()]}));
c.push(H1('Appendix A: Example Alert Forwarded to Shuffle'));
c.push(P('Rule 100905 alert for the harrison web shell request (shortened):'));
c.push(...Code(['{','  "rule": {"id": "100905", "level": 12,','    "description": "AIT UC5: PHP file executed from the WordPress uploads directory (web shell)",','    "mitre": {"id": ["T1190", "T1505.003"]}},','  "location": "/var/log/ait/intranet-access.log",','  "data": {"srcip": "10.237.1.238", "protocol": "GET", "id": "200",','    "url": "/wp-content/uploads/2022/02/yumzrshbwn-1644306962.5811.php?wp_meta=WyJscyIs..."},','  "full_log": "10.237.1.238 - - [08/Feb/2022:07:56:05 +0000] \\"GET /wp-content/uploads/...php?wp_meta=...\\" 200 ..."','}']));
c.push(P('The `wp_meta` parameter is base64 for the command the attacker ran (`["ls", "-l", "/var/www"]`).'));
c.push(H1('Appendix B: Reproducing the Results'));
c.push(...Code(['python ait/fetch_raw.py <ait_root>/raw harrison fox russellmitchell santos shaw wardbeck wheeler wilson','python ait/score.py <ait_root>          # results.md, results.json, known_units.txt','set AIT_DATA=<ait_root>','python -m pytest','python ait/misp_seed.py https://localhost:8444 <misp key>','python ait/replay.py <ait_root> harrison --speed 10']));

const doc=new Document({creator:'Benak Patel, Murat Can',title:'DFIR Course Project Report',
 styles:{default:{document:{run:{font:'Calibri',size:22}}},
  paragraphStyles:[
   {id:'Heading1',name:'Heading 1',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Calibri',size:32,bold:true,color:NAVY},paragraph:{spacing:{before:360,after:160},keepNext:true,outlineLevel:0}},
   {id:'Heading2',name:'Heading 2',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Calibri',size:26,bold:true,color:TEAL},paragraph:{spacing:{before:240,after:120},keepNext:true,outlineLevel:1}}]},
 numbering:{config:[{reference:'bul',levels:[{level:0,format:LevelFormat.BULLET,text:'•',alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:540,hanging:300}}}}]},
  {reference:'num',levels:[{level:0,format:LevelFormat.DECIMAL,text:'%1.',alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:540,hanging:360}}}}]},{reference:'ref',levels:[{level:0,format:LevelFormat.DECIMAL,text:'[%1]',alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:540,hanging:460}}}}]}]},
 sections:[{properties:{page:{margin:{top:1440,bottom:1440,left:1440,right:1440}}},
  footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.RIGHT,children:[new TextRun({text:'DFIR project report, Team 3   |   ',size:16,color:'64748B'}),new TextRun({children:[PageNumber.CURRENT],size:16,color:'64748B'})]})]})},
  children:c}]});
Packer.toBuffer(doc).then(b=>{fs.writeFileSync('DFIR_Project_Report.docx',b);console.log('written')});
