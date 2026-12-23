import {test} from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair, exportJWK, exportPKCS8, SignJWT} from "jose";

test("Worker checks identity and stored events before sending an alert", async t => {
  const {privateKey,publicKey}=await generateKeyPair("RS256",{extractable:true});
  const keys=[{...await exportJWK(publicKey),kid:"test",alg:"RS256"}];
  const token=await new SignJWT({auth_time:Math.floor(Date.now()/1000)})
    .setProtectedHeader({alg:"RS256",kid:"test"})
    .setIssuer("https://securetoken.google.com/radiusmeet")
    .setAudience("radiusmeet").setSubject("alice").setIssuedAt().setExpirationTime("5m").sign(privateKey);
  const env={FIREBASE_SA_JSON:JSON.stringify({
    private_key:await exportPKCS8(privateKey),
    client_email:"radiusmeet-notifications@radiusmeet.iam.gserviceaccount.com"
  })};
  env.WELCOME_GIFT="enabled";
  const sends=[], commits=[];
  const timestamp=Date.now();
  const field=stringValue=>({stringValue});
  let blocked=false, old=false;
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original});
  globalThis.fetch=async (url,opts)=>{
    const path=String(url);
    const doc=fields=>Response.json({fields,updateTime:new Date(timestamp-(old?300000:0)).toISOString()});
    if(path.includes("/settings/welcome"))return doc({enabled:{booleanValue:true},target:field("bob")});
    if(path.endsWith(":beginTransaction"))return Response.json({transaction:"tx"});
    if(path.endsWith(":commit")){commits.push(JSON.parse(opts.body));return Response.json({});}
    if(path.includes("service_accounts/v1/jwk"))return Response.json({keys});
    if(path.includes("oauth2.googleapis.com"))return Response.json({access_token:"mock",expires_in:3600});
    if(path.includes("/contactLinks/"))return doc({from:field("alice"),to:field("bob"),status:field("accepted"),via:field("welcome")});
    if(path.includes("/messages/"))return doc({senderUid:field(path.endsWith("forged")?"bob":"alice")});
    if(path.includes("/blocks/"))return blocked?doc({}):new Response(null,{status:404});
    if(path.includes("/profiles/"))return doc({});
    if(path.includes("/pushDevices/bob/"))return Response.json({documents:[{fields:{token:field("mock-device")}}]});
    if(path.includes("fcm.googleapis.com")){sends.push(JSON.parse(opts.body).message);return Response.json({});}
    throw Error("Unexpected request");
  };
  const worker=(await import("./worker.js")).default;
  const send=(message,jwt=token)=>worker.fetch(new Request("https://local.test/notify",{method:"POST",headers:{authorization:"Bearer "+jwt},body:JSON.stringify({pair:"alice_bob",message})}),env);
  assert.equal((await send("fake","invalid")).status,401);
  assert.equal((await send()).status,204);
  await send();
  assert.equal(commits.length,1);
  const [gift,thread]=commits[0].writes;
  assert.equal(gift.update.fields.senderUid.stringValue,"bob");
  assert.equal(gift.update.fields.payload.stringValue,"personal-welcome");
  assert.equal(gift.currentDocument.exists,false);
  assert.equal(thread.updateTransforms[0].fieldPath,"unread.`alice`");
  assert.equal((await send("first")).status,204);
  await send("first");
  await send("forged");
  old=true; await send("stale"); old=false;
  blocked=true; await send("blocked");
  assert.deepEqual(sends.map(m=>[m.data.uid,m.data.kind]),[["bob","accepted"],["bob","message"]]);
  assert.ok(sends.every(m=>m.token==="mock-device" && !m.notification && !m.data.body));
});
