const pptxgen=require('pptxgenjs');
const {applyTheme}=require('/mnt/skills/public/pptx/scripts/apply_theme.js');
const THEME={name:'DFIR SOC',headFontFace:'Cambria',bodyFontFace:'Calibri',colors:{dk1:'0F172A',lt1:'FFFFFF',dk2:'0F1B2D',lt2:'EEF2F7',accent1:'0F766E',accent2:'F59E0B',accent3:'1E3A5F',accent4:'DC2626',accent5:'64748B',accent6:'14B8A6',hlink:'0F766E',folHlink:'1E3A5F'}};
const pres=new pptxgen(); pres.layout='LAYOUT_WIDE'; // 13.33 x 7.5
pres.theme={headFontFace:THEME.headFontFace,bodyFontFace:THEME.bodyFontFace};
pres.title='DFIR course project'; pres.author='Benak Patel, Murat Can';
const C=pres.SchemeColor;
pres.defineSlideMaster({title:'DARK',background:{color:C.text2},objects:[],slideNumber:{x:12.4,y:7.0,w:0.6,h:0.3,fontSize:10,color:C.background2}});
pres.defineSlideMaster({title:'CONTENT',background:{color:C.background1},
 objects:[{text:{text:'DFIR SOC lab on the AIT Alert Data Set  ·  Team 3',options:{x:0.6,y:7.0,w:8,h:0.3,fontSize:10,color:C.accent5,isTextBox:true}}},
  {placeholder:{options:{name:'title',type:'title',x:0.6,y:0.4,w:12.1,h:0.9,fontSize:32,bold:true,color:C.text2,fontFace:'Cambria',valign:'top',margin:0},text:''}}],
 slideNumber:{x:12.4,y:7.0,w:0.6,h:0.3,fontSize:10,color:C.accent5}});
let sec;
function slide(master,title,section){ if(section!==sec){pres.addSection({title:section}); sec=section;} const s=pres.addSlide({masterName:master,sectionTitle:section}); if(title&&master==='CONTENT') s.addText(title,{placeholder:'title'}); return s;}
const tx=(s,t,o)=>s.addText(t,{isTextBox:true,fontSize:16,color:C.text1,valign:'top',margin:0,...o});
const card=(s,x,y,w,h,fill=C.background2)=>s.addShape(pres.shapes.ROUNDED_RECTANGLE,{x,y,w,h,fill:{color:fill},line:{color:fill},rectRadius:0.12});
const circle=(s,x,y,d,fill,t,tc=C.background1,fs=14)=>{s.addShape(pres.shapes.OVAL,{x,y,w:d,h:d,fill:{color:fill},line:{color:fill}}); s.addText(t,{isTextBox:true,x,y,w:d,h:d,align:'center',valign:'middle',fontSize:fs,bold:true,color:tc,margin:0});};

// 1 Title
let s=slide('DARK',null,'Introduction');
tx(s,'DFIR COURSE PROJECT  ·  IMDR, HDBW',{x:0.8,y:1.3,w:11,h:0.4,fontSize:14,bold:true,color:C.accent6,charSpacing:3});
tx(s,'Detecting and investigating a multi-step attack',{x:0.8,y:1.9,w:11.5,h:1.6,fontSize:44,bold:true,color:C.background1,fontFace:'Cambria'});
tx(s,'Wazuh, Shuffle, MISP and DFIR-IRIS measured against the AIT Alert Data Set',{x:0.8,y:3.6,w:11.5,h:0.6,fontSize:22,color:C.background2});
const chain=['Recon','Web shell','Privilege escalation','Service stop','DNS exfiltration'];
chain.forEach((t,i)=>{const x=0.8+i*2.45; s.addShape(pres.shapes.ROUNDED_RECTANGLE,{x,y:4.7,w:2.15,h:0.7,fill:{color:C.accent1},line:{color:C.accent1},rectRadius:0.1}); tx(s,t,{x,y:4.7,w:2.15,h:0.7,align:'center',valign:'middle',fontSize:14,bold:true,color:C.background1}); if(i<4) tx(s,'›',{x:x+2.15,y:4.7,w:0.3,h:0.7,align:'center',valign:'middle',fontSize:24,color:C.accent2});});
tx(s,'Team 3: Benak Patel, Murat Can   ·   December 2026',{x:0.8,y:6.2,w:11,h:0.4,fontSize:16,color:C.background2});
s.addNotes('Introduce the team and the one-sentence goal: we built an open-source SOC pipeline and measured it on a public labelled attack dataset, not only on our own test events.');

// 2 Problem
s=slide('CONTENT','One attack, ten small traces in different logs','Introduction');
tx(s,'Each event alone looks harmless. In sequence on one host they are a web-to-root intrusion and data theft.',{x:0.6,y:1.35,w:12,h:0.5,fontSize:18,color:C.accent5});
const ph=[['network_scans',0],['service_scans',1],['wpscan',1],['dirb',1],['webshell',1],['cracking',0],['reverse_shell',0],['privilege_escalation',1],['service_stop',1],['dnsteal',1]];
ph.forEach(([n,d],i)=>{const x=0.6+i*1.23; circle(s,x+0.27,2.3,0.6,d?C.accent1:C.accent5,String(i+1),C.background1,16); tx(s,n.replace('_','_\u200b'),{x:x-0.05,y:3.05,w:1.25,h:0.7,align:'center',fontSize:12,color:C.text1});});
s.addShape(pres.shapes.OVAL,{x:0.6,y:4.05,w:0.25,h:0.25,fill:{color:C.accent1},line:{color:C.accent1}}); tx(s,'covered by the lab (7 phases)',{x:0.95,y:4.0,w:4,h:0.35,fontSize:14});
s.addShape(pres.shapes.OVAL,{x:4.6,y:4.05,w:0.25,h:0.25,fill:{color:C.accent5},line:{color:C.accent5}}); tx(s,'no trace in host logs (3 phases)',{x:4.95,y:4.0,w:4,h:0.35,fontSize:14});
card(s,0.6,4.75,12.1,1.85);
tx(s,[{text:'The gap we address',options:{bold:true,fontSize:18,color:C.text2,breakLine:true}},{text:'Course labs usually test detections only on events their authors wrote themselves. That overstates detection rates and hides false positives. We measured ours against the labels of a third-party dataset that also contains days of benign traffic.',options:{fontSize:16}}],{x:0.9,y:4.95,w:11.5,h:1.5});
s.addNotes('Walk through the ten AIT phases. Teal = we detect it, grey = it never reaches a host log. Then the motivation: independent ground truth.');

// 3 Objectives
s=slide('CONTENT','Six objectives, all met','Introduction');
const obj=[['Process AIT-ADS labels','score.py reads labels and logs of all 8 scenarios'],['Rule pack with MITRE tags','Rules 100901–100908, each checked in wazuh-logtest'],['Replay a scenario live','harrison: 417,468 lines in 843 s at 10x'],['Wazuh → Shuffle','Only custom rule ids are forwarded'],['MISP + IRIS cases','One enriched case per rule and source'],['Measure and document gaps','Per-phase detection, delay, false positives']];
obj.forEach(([h,b],i)=>{const x=0.6+(i%3)*4.1,y=1.5+Math.floor(i/3)*2.6; card(s,x,y,3.8,2.3); circle(s,x+0.3,y+0.3,0.6,C.accent1,'✓',C.background1,20); tx(s,h,{x:x+0.3,y:y+1.05,w:3.3,h:0.45,fontSize:18,bold:true,color:C.text2}); tx(s,b,{x:x+0.3,y:y+1.5,w:3.3,h:0.7,fontSize:15,color:C.text1});});
s.addNotes('The six objectives from the synopsis and the evidence for each.');

// 4 Dataset
s=slide('CONTENT','The AIT Alert Data Set gives us ground truth','Method');
const st=[['8','company networks (scenarios)'],['10','labelled attack phases each'],['4–6','days of benign traffic per scenario'],['~700 MB','read out of 125 GB of raw logs']];
st.forEach(([n,l],i)=>{const x=0.6+i*3.1; tx(s,n,{x,y:1.6,w:2.9,h:1.0,fontSize:54,bold:true,color:C.accent1,fontFace:'Cambria'}); tx(s,l,{x,y:2.65,w:2.8,h:0.7,fontSize:15,color:C.accent5});});
card(s,0.6,3.75,5.9,2.85); card(s,6.8,3.75,5.9,2.85);
tx(s,[{text:'AIT-ADS (Zenodo 8263181)',options:{bold:true,fontSize:18,color:C.text2,breakLine:true}},{text:'Stock Wazuh and AMiner alerts',options:{bullet:true,breakLine:true}},{text:'labels.csv: a time window per phase',options:{bullet:true,breakLine:true}},{text:'Alerts outside all windows = false positives',options:{bullet:true}}],{x:0.9,y:3.95,w:5.4,h:2.5,fontSize:15,paraSpaceAfter:6});
tx(s,[{text:'AIT-LDSv2 raw logs (Zenodo 5789064)',options:{bold:true,fontSize:18,color:C.text2,breakLine:true}},{text:'Apache access, auth.log, audit.log, dnsmasq.log',options:{bullet:true,breakLine:true}},{text:'Per-line labels for DNS exfiltration',options:{bullet:true,breakLine:true}},{text:'fetch_raw.py uses HTTP range requests, so the 7–25 GB zips are never fully downloaded',options:{bullet:true}}],{x:7.1,y:3.95,w:5.4,h:2.5,fontSize:15,paraSpaceAfter:6});
s.addNotes('Scenarios: fox, harrison, russellmitchell, santos, shaw, wardbeck, wheeler, wilson. Each has a WordPress intranet, mail servers, DNS server and user hosts.');

// 5 Architecture
s=slide('CONTENT','Architecture: from a log line to an IRIS case','Method');
s.addImage({path:'architecture.png',x:1.36,y:1.4,w:10.6,h:5.43,altText:'Lab architecture: AIT logs to Wazuh, Shuffle, playbook, MISP and DFIR-IRIS'});
s.addNotes('replay.py writes harrison logs into /var/log/ait inside the manager. dns_entropy.py turns dnsmasq queries into finding lines. Wazuh rules fire, the shuffle integration forwards only our rule ids, Shuffle calls the playbook on port 8088, which looks up MISP and opens the IRIS case. The analyst approves any containment.');

// 6 Rules
s=slide('CONTENT','A thin custom rule pack on top of stock Wazuh','Method');
const rows=[['Rule','Use case','Detects','MITRE'],['100901','UC1 service scan','sshd banner grab, Nmap NSE user agent, Suricata ET SCAN','T1046'],['100902','UC2/3 wpscan, dirb','Many 4xx from one source (stock 31151), one alert per 10 min','T1595.002/.003'],['100903','UC4 first sudo','First time a user runs sudo','T1548.003'],['100904','UC4 su → sudo','sudo to root ≤ 10 min after a service account ran su','T1078.003, T1548.003'],['100905','UC5 web shell','PHP answered 2xx from /wp-content/uploads/','T1190, T1505.003'],['100906','UC6 service stop','auditd SERVICE_STOP for a unit outside the baseline','T1489'],['100907','UC7 DNS exfil','dns_entropy.py: label ≥ 30 chars, ≥ 4.0 bits/char','T1048.003']];
s.addTable(rows.map((r,i)=>r.map(c=>({text:c,options:i===0?{bold:true,color:C.background1,fill:{color:C.text2}}:{fill:{color:i%2?C.background1:C.background2}}}))),{x:0.6,y:1.45,w:12.1,colW:[1.1,2.4,6.2,2.4],fontSize:14,color:C.text1,border:{type:'solid',pt:0.5,color:'CBD5E1'},rowH:0.55,valign:'middle'});
s.addNotes('Rule 100908 is a level-3 helper (su by a service account) used by 100904 and not forwarded. Each rule was validated in wazuh-logtest with a real harrison line.');

// 7 Results detection
s=slide('CONTENT','Every observable phase detected in all 8 scenarios','Results');
tx(s,'8/8',{x:0.6,y:1.5,w:3.6,h:1.2,fontSize:72,bold:true,color:C.accent1,fontFace:'Cambria'});
tx(s,'scenarios detected for each of the six rule-covered phases',{x:0.6,y:2.75,w:3.6,h:0.8,fontSize:16,color:C.accent5});
tx(s,'9',{x:0.6,y:3.8,w:3.6,h:1.2,fontSize:72,bold:true,color:C.accent2,fontFace:'Cambria'});
tx(s,'false positives in total for rules 100901–100906 across all scenarios',{x:0.6,y:5.05,w:3.6,h:0.8,fontSize:16,color:C.accent5});
s.addChart(pres.charts.BAR,[{name:'Worst-case delay (s)',labels:['service_scans','wpscan','dirb','webshell','privilege_escalation','service_stop'],values:[15,16,2,6,19,2]}],
 {x:4.6,y:1.4,w:8.1,h:5.3,barDir:'bar',chartColors:['0F766E'],showValue:true,dataLabelPosition:'outEnd',dataLabelColor:'0F172A',dataLabelFontSize:13,dataLabelFontFace:'+mn-lt',
  showTitle:true,title:'Slowest first alert over the 8 scenarios (seconds after phase start)',titleFontSize:15,titleColor:'0F172A',titleFontFace:'+mn-lt',
  catAxisLabelColor:'334155',catAxisLabelFontSize:13,catAxisLabelFontFace:'+mn-lt',valAxisLabelColor:'64748B',valAxisLabelFontSize:12,valAxisLabelFontFace:'+mn-lt',valGridLine:{color:'E2E8F0',size:0.5},catGridLine:{style:'none'},showLegend:false,catAxisOrientation:'maxMin'});
s.addNotes('Offline scoring with score.py over all eight scenarios. Fastest phases fire in 1-2 seconds; slowest is privilege escalation at 10-19 s. False positives: 100901 x1, 100903 x7 (admins first sudo, by design), 100906 x1.');

// 8 UC7
s=slide('CONTENT','DNS exfiltration: judged on per-query labels','Results');
tx(s,[{text:'AIT\'s dnsteal window is 1–2 hours, but the exfiltration queries run for days. Against the window UC7 looks like 0/8 with 1,978 false positives; against the per-query labels it is accurate.',options:{}}],{x:0.6,y:1.4,w:12.1,h:0.8,fontSize:17,color:C.accent5});
const dn=[['Scenario','Exfil queries','Precision','Recall'],['fox','14,672','0.993','0.997'],['harrison','23,592','0.994','0.987'],['russellmitchell','17,693','0.996','0.999'],['santos','12,854','0.990','0.998'],['wardbeck','15,085','0.993','0.979'],['wheeler','19,185','0.994','0.986'],['wilson','21,230','0.989','0.983'],['shaw','0 (161 benign flagged)','n/a','n/a']];
s.addTable(dn.map((r,i)=>r.map(c=>({text:c,options:i===0?{bold:true,color:C.background1,fill:{color:C.text2}}:{fill:{color:i%2?C.background1:C.background2}}}))),{x:0.6,y:2.4,w:7.4,colW:[2.0,2.6,1.4,1.4],fontSize:14,color:C.text1,border:{type:'solid',pt:0.5,color:'CBD5E1'},rowH:0.46,valign:'middle'});
card(s,8.5,2.4,4.2,4.1);
tx(s,'≥ 0.989',{x:8.8,y:2.6,w:3.7,h:0.9,fontSize:48,bold:true,color:C.accent1,fontFace:'Cambria'});
tx(s,'precision in every scenario with exfiltration',{x:8.8,y:3.5,w:3.7,h:0.6,fontSize:15,color:C.accent5});
tx(s,'≥ 0.979',{x:8.8,y:4.7,w:3.7,h:0.9,fontSize:48,bold:true,color:C.accent1,fontFace:'Cambria'});
tx(s,'recall; rule: longest label ≥ 30 chars and ≥ 4.0 bits entropy per char',{x:8.8,y:5.2,w:3.7,h:0.9,fontSize:15,color:C.accent5});
s.addNotes('Explain why the time-window score is unfair for UC7 and that the line labels are the fair measure. shaw contains no exfiltration, so its 161 flagged queries are all false positives.');

// 9 Replay
s=slide('CONTENT','Live replay of harrison through the full pipeline','Results');
tx(s,'417,468 log lines (2 h 20 min of attack) replayed in 843 s at 10x speed. Alerts became de-duplicated IRIS cases enriched from MISP.',{x:0.6,y:1.35,w:12.1,h:0.7,fontSize:17,color:C.accent5});
const rp=[['Rule','Alerts','IRIS case','MISP'],['100901 service scan','1','DFIR-100901-10.237.1.238','hit: harrison attacker'],['100902 web scan / dirb','1','DFIR-100902-10.237.1.238','hit'],['100905 web shell','15','DFIR-100905-10.237.1.238','hit'],['100904 su then sudo to root','4','DFIR-100904-jward','no IP in sudo lines'],['100906 unknown unit autem stopped','1','DFIR-100906-autem','no indicator'],['100907 DNS exfiltration','10','DFIR-100907-192.168.131.109','hit on greer.biz']];
s.addTable(rp.map((r,i)=>r.map(c=>({text:c,options:i===0?{bold:true,color:C.background1,fill:{color:C.text2}}:{fill:{color:i%2?C.background1:C.background2}}}))),{x:0.6,y:2.25,w:12.1,colW:[3.8,1.0,4.3,3.0],fontSize:14,color:C.text1,border:{type:'solid',pt:0.5,color:'CBD5E1'},rowH:0.5,valign:'middle'});
card(s,0.6,5.95,12.1,0.85,C.background2);
tx(s,'De-duplication: 15 web shell alerts and 10 DNS alerts each became one case (one case per rule and source per hour).',{x:0.9,y:6.1,w:11.6,h:0.55,fontSize:15,color:C.text2,valign:'middle'});
s.addNotes('100903 did not fire live because jward\'s first sudo is the same event that the more specific 100904 claims. 100908 (helper, level 3) fired once and is not forwarded.');

// 10 Demo screenshots
s=slide('CONTENT','What the analyst sees','Results');
const shots=[['Wazuh dashboard','Alerts for rules 100901–100907 after the replay'],['DFIR-IRIS case','DFIR-100905: evidence, MITRE, MISP hit, recommended action']];
shots.forEach(([h,b],i)=>{const x=0.6+i*6.2; s.addShape(pres.shapes.ROUNDED_RECTANGLE,{x,y:1.45,w:5.9,h:4.4,fill:{color:'FEF3C7'},line:{color:'B45309',dashType:'dash',width:1.5},rectRadius:0.1}); tx(s,'[ADD SCREENSHOT]\n'+b,{x:x+0.3,y:1.45,w:5.3,h:4.4,align:'center',valign:'middle',fontSize:16,color:'78350F'}); tx(s,h,{x,y:6.0,w:5.9,h:0.4,fontSize:16,bold:true,color:C.text2,align:'center'});});
s.addNotes('Replace both placeholders with screenshots from the lab, or switch to the live demo here (demo.sh uc5 writes the web shell line and shows the alert and the IRIS case).');

// 11 Gaps
s=slide('CONTENT','What host logs cannot see, and what we fixed','Discussion');
const gaps=[['network_scans','ICMP/ARP host discovery reaches no host log; only network sensors (Suricata) see it'],['cracking','Hashes are cracked offline on the attacker machine; nothing to log'],['reverse_shell','Outbound shell writes no web, auth or audit line; needs process or network telemetry']];
tx(s,'Detection gaps',{x:0.6,y:1.4,w:6,h:0.45,fontSize:20,bold:true,color:C.text2});
gaps.forEach(([h,b],i)=>{const y=2.0+i*1.45; circle(s,0.6,y,0.55,C.accent5,'✕',C.background1,16); tx(s,h,{x:1.35,y:y-0.02,w:4.9,h:0.4,fontSize:17,bold:true}); tx(s,b,{x:1.35,y:y+0.4,w:4.9,h:0.9,fontSize:14,color:C.accent5});});
tx(s,'Tuning lessons',{x:6.9,y:1.4,w:6,h:0.45,fontSize:20,bold:true,color:C.text2});
const fx=[['43 to 0','100905 matched WordPress thumbnails of the shell (name-225x300.php). Excluding the pattern removed every false positive, no detection lost.'],['~29,000','31151 alerts from dirb per scenario; ignore=600 on 100902 keeps one alert per 10 minutes.'],['7','100903 alerts on admins\' genuine first sudo; expected for a "first time" rule.']];
fx.forEach(([n,b],i)=>{const y=2.0+i*1.45; tx(s,n,{x:6.9,y:y-0.05,w:1.9,h:0.6,fontSize:26,bold:true,color:C.accent2,fontFace:'Cambria'}); tx(s,b,{x:8.9,y,w:3.8,h:1.3,fontSize:14});});
s.addNotes('Being honest about gaps is part of the result. Closing the reverse shell gap would need auditd execve/connect rules, Sysmon for Linux or Zeek, which AIT did not record.');

// 12 Comparison
s=slide('CONTENT','How we extend the reference SOC architecture','Discussion');
const cmp=[['','Ishfaq (2025)','This project'],['Orchestration','Python + Cortex','Shuffle workflow + playbook webhook'],['Case management','TheHive','DFIR-IRIS with evidence, MITRE, recommendation'],['Test data','Self-simulated events','Public labelled AIT dataset, 8 scenarios'],['Evaluation','> 95% of simulated events','Per-phase rate, delay, false positives, gaps'],['Response','Case creation','Recommended action; analyst decides']];
s.addTable(cmp.map((r,i)=>r.map((c,j)=>({text:c,options:i===0?{bold:true,color:C.background1,fill:{color:j===2?C.accent1:C.text2}}:{bold:j===0,fill:{color:i%2?C.background1:C.background2}}}))),{x:0.6,y:1.5,w:12.1,colW:[2.6,4.0,5.5],fontSize:15,color:C.text1,border:{type:'solid',pt:0.5,color:'CBD5E1'},rowH:0.7,valign:'middle'});
s.addNotes('Reference: M. Ishfaq, An Open-Source SOC Architecture for Automated Detection and Threat Intelligence, IJCDS 2025.');

// 13 Conclusion
s=slide('DARK',null,'Conclusion');
tx(s,'Conclusion',{x:0.8,y:0.7,w:11,h:0.9,fontSize:40,bold:true,color:C.background1,fontFace:'Cambria'});
const cl=['Every phase that touches web, auth, audit or DNS logs was detected in all 8 AIT scenarios within 19 s, with 9 false positives','A live replay produced enriched DFIR-IRIS cases, one per rule and source, with a recommended action','Three phases stay invisible to host logs, and we report them as gaps'];
cl.forEach((t,i)=>{const y=1.9+i*1.0; circle(s,0.8,y,0.55,C.accent6,String(i+1),C.text2,16); tx(s,t,{x:1.6,y:y+0.02,w:10.8,h:0.8,fontSize:18,color:C.background1});});
tx(s,'Next steps',{x:0.8,y:5.0,w:6,h:0.45,fontSize:18,bold:true,color:C.accent2});
tx(s,'Process and network telemetry for the reverse shell  ·  live replay of the other seven scenarios  ·  thresholds checked on unseen data  ·  analyst-approved containment workflow',{x:0.8,y:5.5,w:11.6,h:0.8,fontSize:15,color:C.background2});
tx(s,'Questions?',{x:0.8,y:6.4,w:6,h:0.5,fontSize:20,bold:true,color:C.accent6});
s.addNotes('Close with the three takeaways, then the live demo or questions.');

pres.writeFile({fileName:'DFIR_Project_Presentation.pptx'}).then(async f=>{await applyTheme(f,THEME);console.log('ok')});
