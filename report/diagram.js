const sharp = require('sharp');
const W=1600,H=820;
const box=(x,y,w,h,title,sub,fill,stroke,tc='#0F1B2D')=>`
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
<text x="${x+w/2}" y="${y+(sub?h/2-6:h/2+8)}" text-anchor="middle" font-family="Arial" font-size="24" font-weight="bold" fill="${tc}">${title}</text>
${(sub||[]).map((s,i)=>`<text x="${x+w/2}" y="${y+h/2+22+i*22}" text-anchor="middle" font-family="Arial" font-size="17" fill="${tc}">${s}</text>`).join('')}`;
const arrow=(x1,y1,x2,y2,label,lx,ly)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#334155" stroke-width="3" marker-end="url(#a)"/>${label?`<text x="${lx??(x1+x2)/2}" y="${ly??((y1+y2)/2-10)}" text-anchor="middle" font-family="Arial" font-size="16" fill="#334155">${label}</text>`:''}`;
const T='#E6F7F5',TS='#0F766E',N='#E8EEF7',NS='#1E3A5F',A='#FEF3C7',AS='#B45309';
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<defs><marker id="a" markerUnits="userSpaceOnUse" markerWidth="16" markerHeight="16" refX="14" refY="8" orient="auto"><path d="M0,0 L16,8 L0,16 z" fill="#334155"/></marker></defs>
<rect width="${W}" height="${H}" fill="#FFFFFF"/>
<rect x="20" y="20" width="330" height="780" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="8 6"/>
<text x="185" y="58" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="#475569">AIT data set (input)</text>
${box(45,85,280,120,'AIT-LDSv2 raw logs',['Apache access, auth.log,','audit.log, dnsmasq.log'],N,NS)}
${box(45,255,280,100,'replay.py',['harrison, 10x speed'],N,NS)}
${box(45,405,280,110,'dns_entropy.py',['length ≥ 30, entropy ≥ 4.0','→ dnsexfil.log'],N,NS)}
${box(45,565,280,120,'AIT-ADS labels',['phase windows,','score.py + pytest'],N,NS)}
${arrow(185,205,185,255)}
${arrow(185,355,185,405,'dnsmasq.log',260,385)}
<rect x="400" y="20" width="560" height="780" rx="18" fill="#F0FDFA" stroke="#99F6E4" stroke-width="2" stroke-dasharray="8 6"/>
<text x="680" y="58" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="#0F766E">Wazuh 4.14 (detection)</text>
${box(430,110,500,170,'Wazuh manager',['/var/log/ait/*.log via localfile','AIT decoders + rules 100901–100908','MITRE ATT&amp;CK tags'],T,TS)}
${box(430,360,240,110,'Indexer',['stores alerts'],T,TS)}
${box(690,360,240,110,'Dashboard',['analyst view'],T,TS)}
${box(430,560,500,120,'shuffle integration',['forwards only rule ids 100901–100907'],T,TS)}
${arrow(325,305,430,195,'log lines',360,215)}
${arrow(325,460,430,240)}
${arrow(550,280,550,360)}${arrow(810,280,810,360)}
${arrow(680,280,680,560)}
<rect x="1010" y="20" width="570" height="780" rx="18" fill="#FFFBEB" stroke="#FDE68A" stroke-width="2" stroke-dasharray="8 6"/>
<text x="1295" y="58" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="#B45309">Response and case management</text>
${box(1040,560,510,120,'Shuffle SOAR',['webhook trigger → HTTP node'],A,AS)}
${box(1040,330,510,140,'Playbook webhook :8088',['POST /v1/playbook','dedup: 1 case per rule + source per hour'],A,AS)}
${box(1040,90,240,160,'MISP',['attacker IPs +','exfil domain'],A,AS)}
${box(1310,90,240,160,'DFIR-IRIS 2.4',['case + alert,','evidence, MITRE,','recommendation'],A,AS)}
${arrow(930,620,1040,620,'alert JSON',985,605)}
${arrow(1295,560,1295,470)}
${arrow(1160,330,1160,250,'lookup',1205,300)}
${arrow(1430,330,1430,250,'create case',1495,300)}
<text x="1295" y="740" text-anchor="middle" font-family="Arial" font-size="18" font-style="italic" fill="#78350F">No automatic containment: the analyst approves the action</text>
</svg>`;
sharp(Buffer.from(svg)).png().toFile('architecture.png').then(()=>console.log('ok'));
