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
