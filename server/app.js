import express from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openDatabase, seedDatabase, transaction, createAccount, hashPassword, verifyPassword } from './db.js';

const publicFields = 'id,email,first_name,last_name,role,status,phone,street,postcode,city,country,avatar,notifications,summary,created_at';
const digest = value => createHash('sha256').update(value).digest('hex');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
function text(value, label, max=120, required=true) {
  if(typeof value !== 'string' || value.length>max || (required && !value.trim())) fail(400, `Enter a valid ${label}.`);
  return value.trim();
}
function email(value) {
  const result=text(value,'email',254).toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail(400,'Enter a valid email address.');
  return result;
}
function password(value) {
  if(typeof value!=='string' || value.length<12 || value.length>128) fail(400,'Use a password of 12–128 characters.');
  return value;
}
function dateFilter(value) {
  if(value === undefined || value==='') return '';
  if(typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value) fail(400,'Enter a valid filter date.');
  return value;
}

export function createApp({ filename, seed=true }={}) {
  const db = openDatabase(filename);
  if(seed) seedDatabase(db);
  const app = express();
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    res.set({ 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" });
    if(req.path.startsWith('/api')) res.set('Cache-Control','no-store');
    if(!['GET','HEAD','OPTIONS'].includes(req.method)) {
      const origin=req.get('origin');
      if(origin && origin !== `${req.protocol}://${req.get('host')}`) return res.status(403).json({error:'Cross-origin requests are not allowed.'});
      if(!req.is('application/json')) return res.status(415).json({error:'Use application/json.'});
    }
    next();
  });
  app.use(express.json({limit:'20kb'}));
  app.use('/api',(req,res,next)=>{
    if(!['GET','HEAD','OPTIONS'].includes(req.method) && (!req.body || typeof req.body!=='object' || Array.isArray(req.body))) return res.status(400).json({error:'Send a JSON object with the required fields.'});
    next();
  });
  const userById=id=>db.prepare(`SELECT ${publicFields} FROM users WHERE id=?`).get(id);
  const log=(id,action,detail='')=>db.prepare('INSERT INTO activity_logs(user_id,action,detail) VALUES(?,?,?)').run(id,action,detail);
  function session(req,res,id,remember=false) {
    const token=randomBytes(32).toString('hex'), csrf=randomBytes(24).toString('hex');
    const seconds=remember ? 7*86400 : 86400;
    db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(token),id,csrf,Date.now()+seconds*1000);
    res.cookie('nexa_session',token,{httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',maxAge:seconds*1000,path:'/'});
    return {user:userById(id),csrf};
  }
  function auth(req,res,next) {
    const token=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('nexa_session='))?.slice(13);
    const s=token && db.prepare('SELECT * FROM sessions WHERE token_hash=? AND expires_at>?').get(digest(token),Date.now());
    if(!s) return res.status(401).json({error:'Please sign in to continue.'});
    const u=userById(s.user_id);
    if(u.status!=='Active') return res.status(403).json({error:'Your fictional customer profile is suspended. Contact the lab administrator.'});
    if(!['GET','HEAD'].includes(req.method) && req.get('x-csrf-token')!==s.csrf) return res.status(403).json({error:'Session verification failed. Reload and try again.'});
    req.user=u; req.session=s; next();
  }
  const admin=(req,res,next)=>req.user.role==='admin'?next():res.status(403).json({error:'Administrator access required.'});
  // Bounded, expiring login throttling; never persists passwords or request bodies.
  const attempts=new Map();
  function throttle(req,res,next) {
    const key=req.ip, now=Date.now();
    for(const [k,v] of attempts) if(v.until<now) attempts.delete(k);
    const record=attempts.get(key)||{n:0,until:now+60000};
    attempts.set(key,record);
    if(++record.n>30) return res.status(429).json({error:'Too many attempts. Try again in one minute.'});
    next();
  }
  app.get('/api/health',(req,res)=>res.json({ok:true,simulation:true}));
  app.post('/api/auth/register',throttle,(req,res)=>{
    const b=req.body, mail=email(b.email), pw=password(b.password);
    if(pw!==b.confirmPassword) fail(400,'Passwords do not match.');
    if(b.consent!==true) fail(400,'Acknowledge the fictional simulation.');
    const first=text(b.first_name,'first name',60),last=text(b.last_name,'last name',60);
    if(db.prepare('SELECT id FROM users WHERE email=?').get(mail)) fail(409,'This email already has a fictional account.');
    const id=transaction(db,()=>{
      const uid=Number(db.prepare('INSERT INTO users(email,password_hash,first_name,last_name) VALUES(?,?,?,?)').run(mail,hashPassword(pw),first,last).lastInsertRowid);
      createAccount(db,uid,'current');createAccount(db,uid,'savings');log(uid,'customer.register','Zero-balance fictional accounts created');return uid;
    });
    res.status(201).json(session(req,res,id));
  });
  app.post('/api/auth/login',throttle,(req,res)=>{
    const mail=email(req.body.email), pw=text(req.body.password,'password',128);
    const u=db.prepare('SELECT * FROM users WHERE email=?').get(mail);
    if(!u || !verifyPassword(pw,u.password_hash)) fail(401,'Email or password is incorrect.');
    if(u.status!=='Active') fail(403,'This fictional customer profile is suspended.');
    log(u.id,'auth.login');res.json(session(req,res,u.id,req.body.remember===true));
  });
  app.get('/api/auth/session',auth,(req,res)=>res.json({user:req.user,csrf:req.session.csrf}));
  app.post('/api/auth/logout',auth,(req,res)=>{
    db.prepare('DELETE FROM sessions WHERE token_hash=?').run(req.session.token_hash);
    res.clearCookie('nexa_session',{path:'/'});log(req.user.id,'auth.logout');res.json({ok:true});
  });
  app.use('/api',auth);
  app.get('/api/accounts',(req,res)=>res.json(db.prepare('SELECT * FROM accounts WHERE user_id=? ORDER BY id').all(req.user.id)));
  app.get('/api/recipients',(req,res)=>res.json(db.prepare(`SELECT a.id,a.type,a.iban,a.number,u.first_name||' '||u.last_name AS name,a.user_id FROM accounts a JOIN users u ON u.id=a.user_id WHERE a.status='Active' AND u.status='Active' ORDER BY u.first_name,a.id`).all()));
  function getTransactions(req,all=false) {
    const q=req.query, conditions=all?[]:['a.user_id=?'], params=all?[]:[req.user.id];
    if(q.account){conditions.push('a.id=?');params.push(text(q.account,'account',20));}
    if(q.search){conditions.push('(t.name LIKE ? OR t.description LIKE ? OR a.number LIKE ?)');const term=`%${text(q.search,'search',120)}%`;params.push(term,term,term);}
    if(q.category){conditions.push('t.category=?');params.push(text(q.category,'category',40));}
    if(q.direction==='in') conditions.push('t.amount>0');
    if(q.direction==='out') conditions.push('t.amount<0');
    if(q.status){conditions.push('t.status=?');params.push(text(q.status,'status',20));}
    const from=dateFilter(q.from),to=dateFilter(q.to);
    if(from && to && from>to) fail(400,'The start date must be before the end date.');
    if(from){conditions.push('substr(t.created_at,1,10)>=?');params.push(from);}
    if(to){conditions.push('substr(t.created_at,1,10)<=?');params.push(to);}
    return db.prepare(`SELECT t.*,a.number,a.iban,u.first_name||' '||u.last_name AS customer FROM transactions t JOIN accounts a ON a.id=t.account_id JOIN users u ON u.id=a.user_id ${conditions.length?'WHERE '+conditions.join(' AND '):''} ORDER BY t.created_at DESC,t.id DESC`).all(...params);
  }
  app.get('/api/transactions',(req,res)=>res.json(getTransactions(req)));
  app.get('/api/transactions/:id',(req,res)=>{
    const t=db.prepare(`SELECT t.*,a.number,a.iban FROM transactions t JOIN accounts a ON a.id=t.account_id WHERE t.id=? AND (a.user_id=? OR ?='admin')`).get(req.params.id,req.user.id,req.user.role);
    if(!t) fail(404,'Transaction not found.');res.json(t);
  });
  app.get('/api/dashboard',(req,res)=>{
    const accounts=db.prepare('SELECT * FROM accounts WHERE user_id=?').all(req.user.id);
    const rows=db.prepare('SELECT t.* FROM transactions t JOIN accounts a ON a.id=t.account_id WHERE a.user_id=? ORDER BY t.created_at,t.id').all(req.user.id);
    const month=new Date().toISOString().slice(0,7), current=rows.filter(t=>t.created_at.startsWith(month)&&!['Transfers','Opening balance'].includes(t.category));
    const total=accounts.reduce((s,a)=>s+a.balance,0);
    const trend=Array.from({length:6},(_,i)=>{
      const now=new Date(),start=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,1));
      const end=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,1)).toISOString();
      return {month:start.toISOString().slice(0,7),balance:rows.filter(t=>t.created_at<end).reduce((s,t)=>s+t.amount,0)};
    });
    const spending={};for(const t of current) if(t.amount<0) spending[t.category]=(spending[t.category]||0)-t.amount;
    res.json({total,income:current.filter(t=>t.amount>0).reduce((s,t)=>s+t.amount,0),expenses:current.filter(t=>t.amount<0).reduce((s,t)=>s-t.amount,0),trend,spending,recent:rows.slice(-5).reverse(),accounts});
  });
  app.post('/api/transfers',(req,res)=>{
    const b=req.body,from=Number(b.from_account),to=Number(b.to_account),amount=b.amount;
    if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from===to) fail(400,'Choose two different fictional accounts.');
    if(!Number.isSafeInteger(amount)||amount<=0||amount>100000000) fail(400,'Enter an amount between €0.01 and €1,000,000.00 in integer cents.');
    const description=text(b.description??'','description',140,false),key=text(b.idempotency_key,'transfer reference',100);
    const result=transaction(db,()=>{
      const old=db.prepare('SELECT * FROM transfers WHERE user_id=? AND idempotency_key=?').get(req.user.id,key);
      if(old){if(old.from_account!==from||old.to_account!==to||old.amount!==amount||old.description!==description) fail(409,'This transfer reference has already been used with different details.');return {...old,replayed:true};}
      const source=db.prepare('SELECT * FROM accounts WHERE id=? AND user_id=?').get(from,req.user.id);
      const target=db.prepare(`SELECT a.*,u.status AS customer_status FROM accounts a JOIN users u ON u.id=a.user_id WHERE a.id=?`).get(to);
      if(!source || !target) fail(404,'Fictional account not found.');
      if(source.status!=='Active'||target.status!=='Active'||target.customer_status!=='Active') fail(409,'Both fictional accounts must be active.');
      if(source.balance<amount) fail(422,'Insufficient available balance.');
      const at=new Date().toISOString();
      const id=Number(db.prepare('INSERT INTO transfers(user_id,from_account,to_account,amount,description,idempotency_key,created_at) VALUES(?,?,?,?,?,?,?)').run(req.user.id,from,to,amount,description,key,at).lastInsertRowid);
      db.prepare('UPDATE accounts SET balance=balance-? WHERE id=?').run(amount,from);
      db.prepare('UPDATE accounts SET balance=balance+? WHERE id=?').run(amount,to);
      const targetUser=userById(target.user_id);
      const insert=db.prepare("INSERT INTO transactions(account_id,transfer_id,amount,name,description,category,created_at) VALUES(?,?,?,?,?,'Transfers',?)");
      insert.run(from,id,-amount,`${targetUser.first_name} ${targetUser.last_name}`,description,at);
      insert.run(to,id,amount,`${req.user.first_name} ${req.user.last_name}`,description,at);
      log(req.user.id,'transfer.complete',`Transfer NX-T${id}: ${amount} fictional cents`);
      return db.prepare('SELECT * FROM transfers WHERE id=?').get(id);
    });
    res.status(result.replayed?200:201).json(result);
  });
  app.patch('/api/profile',(req,res)=>{
    const b=req.body,mail=email(b.email),first=text(b.first_name,'first name',60),last=text(b.last_name,'last name',60);
    const other=db.prepare('SELECT id FROM users WHERE email=? AND id<>?').get(mail,req.user.id);
    if(other) fail(409,'This email is already in use.');
    const values=['phone','street','postcode','city','country'].map(k=>text(b[k]??'',k,120,false));
    const avatar=['sage','sand','slate'].includes(b.avatar)?b.avatar:req.user.avatar;
    db.prepare('UPDATE users SET email=?,first_name=?,last_name=?,phone=?,street=?,postcode=?,city=?,country=?,avatar=?,notifications=?,summary=? WHERE id=?').run(mail,first,last,...values,avatar,b.notifications===false?0:1,b.summary===false?0:1,req.user.id);
    log(req.user.id,'profile.update');res.json(userById(req.user.id));
  });
  app.post('/api/profile/password',(req,res)=>{
    const b=req.body,pw=password(b.password),old=text(b.currentPassword,'current password',128);
    if(pw!==b.confirmPassword) fail(400,'Passwords do not match.');
    const u=db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
    if(!verifyPassword(old,u.password_hash)) fail(400,'Current password is incorrect.');
    transaction(db,()=>{db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(pw),req.user.id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.user.id);log(req.user.id,'auth.password_changed');});
    res.json(session(req,res,req.user.id));
  });
  app.use('/api/admin',admin);
  app.get('/api/admin/overview',(req,res)=>res.json({customers:db.prepare("SELECT count(*) n FROM users WHERE role='customer'").get().n,accounts:db.prepare("SELECT count(*) n FROM accounts WHERE status='Active'").get().n,transfers:db.prepare('SELECT count(*) n FROM transfers').get().n}));
  app.get('/api/admin/customers',(req,res)=>{
    let rows=db.prepare(`SELECT ${publicFields.split(',').map(f=>'u.'+f).join(',')},COALESCE((SELECT sum(balance) FROM accounts WHERE user_id=u.id),0) AS balance FROM users u WHERE role='customer' ORDER BY id`).all();
    if(req.query.search){const q=text(req.query.search,'search',120).toLowerCase();rows=rows.filter(u=>`${u.id} ${u.first_name} ${u.last_name} ${u.email}`.toLowerCase().includes(q));}
    if(req.query.status) rows=rows.filter(u=>u.status===req.query.status);
    res.json(rows);
  });
  app.patch('/api/admin/customers/:id',(req,res)=>{
    const status=req.body.status;
    if(!['Active','Suspended'].includes(status)) fail(400,'Choose a valid customer status.');
    const u=userById(req.params.id);if(!u||u.role!=='customer') fail(404,'Customer not found.');
    transaction(db,()=>{db.prepare('UPDATE users SET status=? WHERE id=?').run(status,u.id);if(status==='Suspended')db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);log(req.user.id,'admin.customer_status',`Customer ${u.id}: ${status}`);});res.json(userById(u.id));
  });
  app.get('/api/admin/accounts',(req,res)=>res.json(db.prepare("SELECT a.*,u.first_name||' '||u.last_name AS customer FROM accounts a JOIN users u ON u.id=a.user_id ORDER BY a.id").all()));
  app.post('/api/admin/accounts',(req,res)=>{
    const u=userById(Number(req.body.user_id)),type=req.body.type;
    if(!u||u.role!=='customer') fail(400,'Select a customer.');
    if(!['current','savings'].includes(type)) fail(400,'Choose a current or savings account.');
    const id=transaction(db,()=>{const id=createAccount(db,u.id,type);log(req.user.id,'admin.account_created',`Account ${id} for customer ${u.id}`);return id;});res.status(201).json(db.prepare('SELECT * FROM accounts WHERE id=?').get(id));
  });
  app.patch('/api/admin/accounts/:id',(req,res)=>{
    if(!['Active','Frozen'].includes(req.body.status)) fail(400,'Choose a valid account status.');
    const result=db.prepare('UPDATE accounts SET status=? WHERE id=?').run(req.body.status,req.params.id);
    if(!result.changes) fail(404,'Account not found.');log(req.user.id,'admin.account_status',`Account ${req.params.id}: ${req.body.status}`);res.json({ok:true});
  });
  app.get('/api/admin/transactions',(req,res)=>res.json(getTransactions(req,true)));
  app.get('/api/admin/logs',(req,res)=>res.json(db.prepare("SELECT l.*,u.first_name||' '||u.last_name AS actor FROM activity_logs l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 200").all()));
  app.use('/api',(req,res)=>res.status(404).json({error:'API endpoint not found.'}));
  app.use('/design',express.static(fileURLToPath(new URL('../design/',import.meta.url)),{dotfiles:'deny'}));
  app.use(express.static(fileURLToPath(new URL('../public/',import.meta.url))));
  app.use((req,res)=>res.status(404).send('Page not found.'));
  app.use((error,req,res,next)=>{
    const code=error.status||500;
    if(code>=500) console.error(error);
    res.status(code).json({error:code>=500?'The simulation could not complete this request. Please try again.':error.message});
  });
  return { app, db };
}
