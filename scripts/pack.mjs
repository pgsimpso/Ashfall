import fs from'node:fs'
const M={'.webp':'image/webp','.mp3':'audio/mpeg','.woff2':'font/woff2','.woff':'font/woff'},D='dist/',P=D+'assets/',R=(p,e='utf8')=>fs.readFileSync(p,e),W=fs.writeFileSync,K=(c,m)=>{if(c)throw Error(m)},Q={'.css':[],'.js':[]},E=[]
for(const f of fs.readdirSync(P)){const e=f.slice(f.lastIndexOf('.')||99),t=M[e];if(t)E.push([f,`data:${t};base64,${R(P+f,'base64')}`]);else if(Q[e])Q[e].push(f);else K(1,f)}
const[css,js]=Object.values(Q).map(m=>{K(m.length-1,'bundle');let s=R(P+m[0]);for(const[f,u]of E)for(const p of['./assets/','./',''])s=s.replaceAll(p+f,u);K(E.some(([f])=>s.includes(f)),'asset');return s}),
 lic=['three','crashcat'].map(p=>`${p}\n\n${R(`node_modules/${p}/LICENSE`)}`).join('\n')+`
Ashfall Display & Ashfall Serif (condensed derivatives of Linux Libertine Display G / Linux Libertine G)
Licensed under the SIL Open Font License, Version 1.1 (http://scripts.sil.org/OFL) and GPLv2+ with font exception.
Original typeface design by Philipp H. Poll (Linux Libertine Open Fonts Project).

CMU Graphics Lab Motion Capture Database (https://mocap.cs.cmu.edu/)

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
CMU permits inclusion in products and prohibits direct resale of motion data, including conversions.
BVH source https://github.com/Shriinivas/cmubvh
`,sc='<script type="module">',out=D+'Ashfall.html'
W(D+'THIRD-PARTY-NOTICES.txt',lic)
const h=R(D+'index.html').replace(/<script [^>]*src="[^"]+\.js"><\/script>/,()=>sc+js.replaceAll('</script','<\\/script')+'</script>').replace(/<link [^>]*href="[^"]+\.css">/,()=>`<style>${css}</style>`).replace('</html>',()=>`<!--\n${lic}\n-->\n</html>`)
K(!h.includes('<style>')||!h.includes(sc),'embed')
W(out,h);console.log('Portable build written to '+out)
