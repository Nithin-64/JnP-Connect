// Emergency reset (e.g. the host forgot their own password).
// 1) Stop the server  2) node reset-password.js host NewPass123  3) Start the server again
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const FILE=process.env.DATA_FILE||path.join(__dirname,'data','db.json'),[,,un,pw]=process.argv;
if(!un||!pw||pw.length<6){console.log('Usage: node reset-password.js <username> <new-password, 6+ characters>');process.exit(1)}
const db=JSON.parse(fs.readFileSync(FILE,'utf8')),u=db.users.find(x=>x.username===un.toLowerCase());
if(!u){console.log('No such user. Users: '+db.users.map(x=>x.username).join(', '));process.exit(1)}
const salt=crypto.randomBytes(16).toString('hex');
Object.assign(u,{salt,hash:crypto.scryptSync(pw,salt,32).toString('hex'),temp:true});delete u.resetRequested;
for(const k in db.sessions)if(db.sessions[k]===u.id)delete db.sessions[k];
fs.writeFileSync(FILE+'.tmp',JSON.stringify(db));fs.renameSync(FILE+'.tmp',FILE);
console.log('Done. '+u.username+' must choose a new password at next sign-in. Now restart the server.');
