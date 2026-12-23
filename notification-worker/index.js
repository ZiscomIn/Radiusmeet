import {verifyIdToken} from "./auth.ts";
import {accessToken} from "./google.ts";

const project = "radiusmeet";
const root = "https://firestore.googleapis.com/v1/projects/"+project+"/databases/(default)/documents/";
const cors = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization,content-type","Access-Control-Allow-Methods":"POST,OPTIONS"};
const reply = status => new Response(null,{status,headers:cors});
const recent = new Map();
const limits = new Map();
const valid = id => typeof id === "string" && /^[a-zA-Z0-9_-]{1,260}$/.test(id);
export function destination(uid, link, message) {
  const from = link?.from?.stringValue, to = link?.to?.stringValue;
  if (!valid(from) || !valid(to) || ![from,to].includes(uid) || from===to) return;
  const state = link.status?.stringValue;
  if (message) return state==="accepted" && message.senderUid?.stringValue===uid ? [uid===to?from:to,"message"] : undefined;
  if (state==="pending" && uid===from) return [to,"request"];
  if (state!=="accepted") return;
  const direct = link.via?.stringValue==="welcome";
  if (uid===(direct?from:to)) return [direct?to:from,"accepted"];
}

async function deliverWelcome(link, pair, read, headers) {
  const owner = link.fields.to.stringValue;
  const friend = link.fields.from.stringValue;
  const settings = (await read("settings/welcome"))?.fields;
  if (!settings?.enabled?.booleanValue || settings.target?.stringValue !== owner) return;
  const other = await read("profiles/" + owner + "?mask.fieldPaths=banned");
  if (!other || other.fields?.banned?.booleanValue) return;
  const base = "projects/" + project + "/databases/(default)/documents/";
  const thread = base + "conversations/" + pair;
  const str = stringValue => ({stringValue});
  const post = (action, body) => fetch(root.slice(0,-1)+":"+action,{
    method:"POST",headers,body:JSON.stringify(body),redirect:"error"
  });
  const {transaction} = await (await post("beginTransaction",{})).json();
  if (!transaction) throw Error("Missing transaction");
  const suffix = "?transaction="+encodeURIComponent(transaction);
  const [current, forward, reverse, config] = await Promise.all([
    read("contactLinks/"+pair+suffix),read("blocks/"+owner+"/blocked/"+friend+suffix),
    read("blocks/"+friend+"/blocked/"+owner+suffix),read("settings/welcome"+suffix)
  ]);
  if (current?.updateTime !== link.updateTime || forward || reverse ||
      !config?.fields?.enabled?.booleanValue || config.fields.target?.stringValue !== owner) {
    await post("rollback",{transaction});
    return;
  }
  const when = {integerValue: String(Date.now())};
  // A create-only message makes the entire commit idempotent across Worker instances.
  const writes = [
    {update:{name:thread+"/messages/personal-welcome",fields:{
      senderUid:str(owner),body:str("🎁 Welcome to Radius Meet"),kind:str("gift"),
      payload:str("personal-welcome"),createdAt:when
    }},currentDocument:{exists:false}},
    {update:{name:thread,fields:{
      members:{arrayValue:{values:[owner,friend].sort().map(str)}},
      lastBody:str("🎁 Gift"),lastAt:when,lastSender:str(owner)
    }},updateMask:{fieldPaths:["members","lastBody","lastAt","lastSender"]},
    updateTransforms:[{fieldPath:"unread.`"+friend+"`",increment:{integerValue:"1"}}]}
  ];
  const response = await post("commit",{writes,transaction});
  if (!response.ok && response.status !== 409) throw Error("Welcome commit failed");
}

async function handle(req,env) {
  if(req.method==="OPTIONS") return reply(204);
  if(req.method!=="POST" || new URL(req.url).pathname!=="/notify") return reply(404);
  if(Number(req.headers.get("content-length"))>2048) return reply(413);
  const {pair,message}=await req.json().catch(()=>({})) || {};
  if(!valid(pair) || (message!==undefined && !valid(message))) return reply(400);
  const user=await verifyIdToken({FIREBASE_PROJECT_ID:project},req.headers.get("authorization")).catch(()=>null);
  if(!user || !valid(user.uid)) return reply(401);
  const uid=user.uid, now=Date.now();
  for(const map of [recent,limits]) for(const [key,item] of map) if(item.until<now) map.delete(key);
  const bucket=limits.get(uid)||{count:0,until:now+60000};
  limits.set(uid,bucket);
  if(++bucket.count>40) return reply(429);
  const event=pair+"/"+(message||"contact")+"/"+uid;
  if(recent.has(event)) return reply(204);
  const secret=env.FIREBASE_SA_JSON;
  if(JSON.parse(secret).client_email!=="radiusmeet-notifications@radiusmeet.iam.gserviceaccount.com") return reply(503);
  const auth=await accessToken(secret,"https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging");
  const headers={Authorization:"Bearer "+auth,"Content-Type":"application/json"};
  async function read(path){
    const res=await fetch(root+path,{headers,redirect:"error"});
    if(res.status===404) return null;
    if(!res.ok) throw Error("Firestore");
    return res.json();
  }
  const link=await read("contactLinks/"+pair);
  if(!link) return reply(204);
  const record=message?await read("conversations/"+pair+"/messages/"+message):link;
  if(!record || !(Math.abs(now-Date.parse(record.updateTime))<120000)) return reply(204);
  const target=destination(uid,link.fields,message?record.fields:null);
  if(!target || pair!==[uid,target[0]].sort().join("_")) return reply(204);
  const [receiver,kind]=target;
  const [a,b,profile]=await Promise.all([read("blocks/"+uid+"/blocked/"+receiver),read("blocks/"+receiver+"/blocked/"+uid),read("profiles/"+uid+"?mask.fieldPaths=banned")]);
  if(a||b||!profile||profile.fields?.banned?.booleanValue) return reply(204);
  if(kind==="accepted" && env.WELCOME_GIFT==="enabled") {
    await deliverWelcome(link,pair,read,headers).catch(()=>console.warn("Welcome delivery failed"));
  }
  const devices=await read("pushDevices/"+receiver+"/tokens?pageSize=10&orderBy=updated%20desc");
  if(recent.has(event)) return reply(204);
  recent.set(event,{until:now+120000});
  for(const device of devices?.documents||[]){
    const token=device.fields?.token?.stringValue;
    if(!token) continue;
    const result=await fetch("https://fcm.googleapis.com/v1/projects/"+project+"/messages:send",{method:"POST",headers,body:JSON.stringify({message:{token,android:{priority:"HIGH",ttl:"3600s"},data:{uid:receiver,kind,event:record.updateTime+":"+kind}}})});
    if(!result.ok) console.warn("FCM delivery failed",result.status);
    await result.body?.cancel();
  }
  return reply(204);
}
export default { fetch(req,env){return handle(req,env).catch(()=>reply(503))} };
