// JnP Connect: zero-dependency Node.js server (Node 18+). Data lives in data/db.json.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,FILE=process.env.DATA_FILE||path.join(__dirname,'data','db.json');
const ST=['Pending','In Progress','Completed'],PR=['Low','Medium','High','Urgent'];
const id=()=>crypto.randomUUID();
const hp=(pw,salt=crypto.randomBytes(16).toString('hex'))=>({salt,hash:crypto.scryptSync(pw,salt,32).toString('hex')});
const ok=(u,pw)=>{const h=crypto.scryptSync(pw,u.salt,32),b=Buffer.from(u.hash,'hex');return b.length===h.length&&crypto.timingSafeEqual(h,b)};
const mk=(name,username,role,pw)=>({id:id(),name,username,role,...hp(pw),temp:true});
const pub=u=>({id:u.id,name:u.name,username:u.username,role:u.role,temp:u.temp});
const pubH=u=>({...pub(u),reset:!!u.resetRequested});
const str=(v,n=200)=>String(v??'').trim().slice(0,n);
function save(){fs.mkdirSync(path.dirname(FILE),{recursive:true});fs.writeFileSync(FILE+'.tmp',JSON.stringify(db));fs.renameSync(FILE+'.tmp',FILE)}
let db;
try{db=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch{
 db={users:[mk('Host','host','host','host123'),...['JAGADISH','MAHESH','PREETI','RAM BABU','REHAMAN','RAMESH'].map(n=>mk(n,n.toLowerCase().replace(/\s/g,''),'user','welcome123'))],
 projects:[['Epiroc',''],['Ctrl S GBDC 4th floor','Ctrl S'],['Ctrl S Cooling towers','Ctrl S'],['Ctrl S TFA + VRF','Ctrl S']].map(([name,client])=>({id:id(),name,client})),tasks:[],sessions:{}};save()}
const fails={};
http.createServer(async(req,res)=>{
 const send=(c,o,h={})=>{res.writeHead(c,{'content-type':'application/json',...h});res.end(JSON.stringify(o))};
 try{
  const p=new URL(req.url,'http://x').pathname,m=req.method;
  if(m==='GET'&&(p==='/'||p==='/index.html')){res.writeHead(200,{'content-type':'text/html; charset=utf-8','x-content-type-options':'nosniff'});return res.end(fs.readFileSync(path.join(__dirname,'public','index.html')))}
  if(!p.startsWith('/api/'))return send(404,{error:'Not found'});
  let body={};
  if(m==='POST'||m==='PUT'){let s='';for await(const c of req){s+=c;if(s.length>1e5)return send(413,{error:'Too large'})}try{body=s?JSON.parse(s):{}}catch{return send(400,{error:'Bad JSON'})}}
  const sid=(/(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie||'')||[])[1],me=db.users.find(u=>u.id===db.sessions[sid]);
  const secure=req.headers['x-forwarded-proto']==='https'?'; Secure':'';
  if(m==='POST'&&p==='/api/login'){
   const ip=req.socket.remoteAddress,f=fails[ip]||(fails[ip]={n:0,t:Date.now()});if(Date.now()-f.t>9e5){f.n=0;f.t=Date.now()}
   if(f.n>=10)return send(429,{error:'Too many attempts. Try again in 15 minutes.'});
   const u=db.users.find(x=>x.username===str(body.username).toLowerCase());
   if(!u||!ok(u,String(body.password||''))){f.n++;return send(401,{error:'Wrong username or password.'})}
   f.n=0;const t=crypto.randomBytes(32).toString('hex');db.sessions[t]=u.id;save();
   return send(200,pub(u),{'set-cookie':`sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`})}
  if(m==='POST'&&p==='/api/forgot'){ // member asks the host for a password reset
   const k='f'+req.socket.remoteAddress,f=fails[k]||(fails[k]={n:0,t:Date.now()});if(Date.now()-f.t>9e5){f.n=0;f.t=Date.now()}
   if(f.n>=10)return send(429,{error:'Too many requests. Try again later.'});f.n++;
   const u=db.users.find(x=>x.username===str(body.username).toLowerCase());if(u){u.resetRequested=Date.now();save()}
   return send(200,{ok:true})}
  if(!me)return send(401,{error:'Please sign in'});
  if(m==='POST'&&p==='/api/logout'){delete db.sessions[sid];save();return send(200,{},{'set-cookie':'sid=; Max-Age=0; Path=/'})}
  if(m==='GET'&&p==='/api/me')return send(200,pub(me));
  if(m==='POST'&&p==='/api/password'){const pw=String(body.password||'');if(pw.length<6)return send(400,{error:'Use at least 6 characters.'});Object.assign(me,hp(pw),{temp:false});save();return send(200,{})}
  if(m==='GET'&&p==='/api/data')return send(200,{users:db.users.map(me.role==='host'?pubH:pub),projects:db.projects,tasks:me.role==='host'?db.tasks:db.tasks.filter(t=>t.assignee===me.id)});
  const r=/^\/api\/(projects|tasks|users)(?:\/([\w-]+))?$/.exec(p);if(!r)return send(404,{error:'Not found'});
  const col=r[1],item=r[2]&&db[col].find(x=>x.id===r[2]);
  if(me.role!=='host'){ // members: only status/notes of their own tasks
   if(col==='tasks'&&m==='PUT'&&item&&item.assignee===me.id){if(ST.includes(body.status))item.status=body.status;if(body.notes!==undefined)item.notes=str(body.notes,2000);save();return send(200,item)}
   return send(403,{error:'Host access required'})}
  if(r[2]&&!item)return send(404,{error:'Not found'});
  if(m==='DELETE'){
   if(col==='users'){if(item.id===me.id)return send(400,{error:'You cannot delete yourself.'});db.tasks.forEach(t=>{if(t.assignee===item.id)t.assignee=''});for(const k in db.sessions)if(db.sessions[k]===item.id)delete db.sessions[k]}
   if(col==='projects')db.tasks=db.tasks.filter(t=>t.project_id!==item.id);
   db[col]=db[col].filter(x=>x!==item);save();return send(200,{})}
  if(m!=='POST'&&m!=='PUT')return send(405,{error:'Method not allowed'});
  const b=body,o=item||{id:id()},bad=e=>send(400,{error:e});
  if(col==='projects'){o.name=str(b.name??o.name);o.client=str(b.client??o.client);if(!o.name)return bad('Project name required')}
  if(col==='tasks'){o.title=str(b.title??o.title,300);if(!o.title)return bad('Task title required');
   const pid=b.project_id??o.project_id;if(!db.projects.some(x=>x.id===pid))return bad('Choose a project');o.project_id=pid;
   o.assignee=b.assignee!==undefined?(db.users.some(u=>u.id===b.assignee)?b.assignee:''):(o.assignee||'');
   o.due=b.due!==undefined?(/^\d{4}-\d\d-\d\d$/.test(b.due)?b.due:''):(o.due||'');
   o.priority=PR.includes(b.priority)?b.priority:(o.priority||'Medium');o.status=ST.includes(b.status)?b.status:(o.status||'Pending');o.notes=str(b.notes??o.notes,2000)}
  if(col==='users'){const un=str(b.username??o.username).toLowerCase().replace(/\s+/g,''),role=b.role==='host'?'host':(b.role==='user'?'user':(o.role||'user'));
   if(!un||!str(b.name??o.name))return bad('Name and username required');if(db.users.some(u=>u.username===un&&u.id!==o.id))return bad('That username is taken.');
   if(o.role==='host'&&role!=='host'&&db.users.filter(u=>u.role==='host').length===1)return bad('There must be at least one host.');
   const pw=str(b.password,100);if((!item&&!pw)||(pw&&pw.length<6))return bad('Password needs 6+ characters.');
   o.name=str(b.name??o.name);o.username=un;o.role=role;if(pw){delete o.resetRequested;Object.assign(o,hp(pw),{temp:true});for(const k in db.sessions)if(db.sessions[k]===o.id)delete db.sessions[k]}}
  if(!item)db[col][col==='tasks'?'unshift':'push'](o);
  save();send(200,col==='users'?pub(o):o);
 }catch(e){console.error(e);send(500,{error:'Server error'})}
}).listen(PORT,()=>console.log('JnP Connect running on http://localhost:'+PORT));
