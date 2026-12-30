const COOKIE = 'kisubi_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const PUBLIC_FIELDS = [
  'academic_year','full_name','dob','birth_place','nationality','district','address','class',
  'religion','father_name','mother_name','guardian_phone','alternative_phone','occupation',
  'guardian_email','guardian_address','previous_school','school_district','ple_year','ple_index',
  'english_grade','math_grade','science_grade','sst_grade','parish','priest','baptism_date',
  'confirmation_date','reason','other_information'
];
const COLS = {
  academic_year:'academic_year', full_name:'full_name', dob:'dob', birth_place:'birth_place',
  nationality:'nationality', district:'district', address:'address', class:'class_applying_for',
  religion:'religion', father_name:'father_name', mother_name:'mother_name', guardian_phone:'guardian_phone',
  alternative_phone:'alternative_phone', occupation:'occupation', guardian_email:'guardian_email',
  guardian_address:'guardian_address', previous_school:'previous_school', school_district:'school_district',
  ple_year:'ple_year', ple_index:'ple_index', english_grade:'english_grade', math_grade:'math_grade',
  science_grade:'science_grade', sst_grade:'sst_grade', parish:'parish', priest:'priest',
  baptism_date:'baptism_date', confirmation_date:'confirmation_date', reason:'reason', other_information:'other_information'
};

function json(data, status=200, headers={}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', ...headers }});
}
function b64url(bytes) {
  let s=''; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function unb64url(s) { s=s.replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; return Uint8Array.from(atob(s), c=>c.charCodeAt(0)); }
async function sign(value, secret) {
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return b64url(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)));
}
async function makeSession(secret) {
  const payload=b64url(new TextEncoder().encode(JSON.stringify({exp:Math.floor(Date.now()/1000)+SESSION_SECONDS})));
  return payload+'.'+await sign(payload,secret);
}
async function validSession(request, secret) {
  const raw=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));
  if(!raw) return false;
  const token=decodeURIComponent(raw.slice(COOKIE.length+1)); const [payload,mac]=token.split('.'); if(!payload||!mac) return false;
  if(await sign(payload,secret)!==mac) return false;
  try { return JSON.parse(new TextDecoder().decode(unb64url(payload))).exp > Math.floor(Date.now()/1000); } catch { return false; }
}
function sameOrigin(request) { const origin=request.headers.get('Origin'); return !origin || origin===new URL(request.url).origin; }
function clean(value, max=2000) { return String(value ?? '').trim().slice(0,max); }
function reference() { return 'KMS-'+new Date().getFullYear()+'-'+crypto.randomUUID().slice(0,8).toUpperCase(); }

export default {
 async fetch(request, env) {
  const url=new URL(request.url); const path=url.pathname;
  if(!path.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Static assets binding ASSETS is not configured.',{status:404});
  if(request.method==='OPTIONS') return new Response(null,{status:204,headers:{'Allow':'GET, POST, PATCH, OPTIONS'}});
  if(path==='/api/health' && request.method==='GET') return json({ok:true,service:'Kisubi backend'});
  if(path==='/api/login' && request.method==='POST') {
    if(!sameOrigin(request)) return json({error:'Invalid request origin.'},403);
    let body; try { body=await request.json(); } catch { return json({error:'Invalid request.'},400); }
    if(!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({error:'Administrator secrets are not configured.'},503);
    if(typeof body.password!=='string' || body.password!==env.ADMIN_PASSWORD) return json({error:'Incorrect password.'},401);
    const token=await makeSession(env.SESSION_SECRET);
    return json({ok:true},200, { 'Set-Cookie':`${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_SECONDS}` });
  }
  if(path==='/api/logout' && request.method==='POST') return json({ok:true},200,{'Set-Cookie':`${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`});
  if(path==='/api/session' && request.method==='GET') return json({authenticated:await validSession(request,env.SESSION_SECRET||'')});
  const authenticated=await validSession(request,env.SESSION_SECRET||'');
  if(path.startsWith('/api/admin/') && !authenticated) return json({error:'Please sign in again.'},401);
  if(path==='/api/applications' && request.method==='POST') {
    if(!sameOrigin(request)) return json({error:'Invalid request origin.'},403);
    let body; try { body=await request.json(); } catch { return json({error:'Invalid form data.'},400); }
    const data={}; for(const key of PUBLIC_FIELDS) data[key]=clean(body[key], key==='reason'||key==='other_information'||key==='guardian_address'?4000:250);
    if(!data.full_name || !data.dob || !data.class || !data.guardian_phone || !data.previous_school) return json({error:'Please complete all required fields.'},400);
    if(data.guardian_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.guardian_email)) return json({error:'Enter a valid guardian email address.'},400);
    const id=crypto.randomUUID(), ref=reference(), submitted=new Date().toISOString();
    const keys=Object.keys(COLS), columns=keys.map(k=>COLS[k]);
    const values=keys.map(k=>data[k]);
    const sql=`INSERT INTO applications (id,reference,submitted_at,${columns.join(',')}) VALUES (${Array(columns.length+3).fill('?').join(',')})`;
    try { await env.DB.prepare(sql).bind(id,ref,submitted,...values).run(); }
    catch(e) { return json({error:'The application could not be saved. Please try again later.'},500); }
    return json({ok:true,reference:ref},201);
  }
  if(path==='/api/admin/applications' && request.method==='GET') {
    const q=clean(url.searchParams.get('q'),100), status=clean(url.searchParams.get('status'),30);
    let stmt=env.DB.prepare(`SELECT id,reference,submitted_at,full_name,dob,class_applying_for,guardian_phone,guardian_email,previous_school,status FROM applications WHERE (?='' OR status=?) AND (?='' OR full_name LIKE '%'||?||'%' OR reference LIKE '%'||?||'%' OR guardian_phone LIKE '%'||?||'%') ORDER BY submitted_at DESC LIMIT 300`).bind(status,status,q,q,q,q);
    const {results=[]}=await stmt.all(); return json({applications:results});
  }
  const detail=path.match(/^\/api\/admin\/applications\/([a-f0-9-]+)$/i);
  if(detail && request.method==='GET') {
    const row=await env.DB.prepare('SELECT * FROM applications WHERE id=?').bind(detail[1]).first();
    return row?json({application:row}):json({error:'Application not found.'},404);
  }
  if(detail && request.method==='PATCH') {
    if(!sameOrigin(request)) return json({error:'Invalid request origin.'},403);
    let body; try { body=await request.json(); } catch { return json({error:'Invalid update.'},400); }
    const status=clean(body.status,30), notes=clean(body.admin_notes,4000);
    if(!['New','Under review','Accepted','Waitlisted','Not accepted'].includes(status)) return json({error:'Invalid status.'},400);
    const result=await env.DB.prepare('UPDATE applications SET status=?,admin_notes=? WHERE id=?').bind(status,notes,detail[1]).run();
    return result.meta.changes?json({ok:true}):json({error:'Application not found.'},404);
  }
  return json({error:'Not found.'},404);
 }
};
