import { createClient } from "npm:@supabase/supabase-js@2.95.0";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type,x-hub-signature-256","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
function eq(a:string,b:string){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
async function signed(raw:Uint8Array,header:string|null,secret:string){
 if(!header?.startsWith("sha256="))return false;
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=new Uint8Array(await crypto.subtle.sign("HMAC",key,raw));
 return eq(header.slice(7).toLowerCase(),[...digest].map(x=>x.toString(16).padStart(2,"0")).join(""));
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 const verify=Deno.env.get("META_VERIFY_TOKEN"),secret=Deno.env.get("META_APP_SECRET");
 if(!verify||!secret||!Deno.env.get("META_PAGE_ACCESS_TOKEN"))return json({error:"Messenger integration is not configured."},503);
 if(req.method==="GET"){const u=new URL(req.url);return u.searchParams.get("hub.mode")==="subscribe"&&eq(u.searchParams.get("hub.verify_token")||"",verify)?new Response(u.searchParams.get("hub.challenge")||"",{headers:cors}):new Response("Forbidden",{status:403,headers:cors});}
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:cors});
 const raw=new Uint8Array(await req.arrayBuffer());if(!await signed(raw,req.headers.get("x-hub-signature-256"),secret))return new Response("Invalid signature",{status:401,headers:cors});
 let payload:any;try{payload=JSON.parse(new TextDecoder().decode(raw));}catch{return json({error:"Invalid JSON"},400);}
 if(payload.object!=="page")return json({received:true});
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 for(const entry of payload.entry||[])for(const ev of entry.messaging||[]){
  const echo=!!ev.message?.is_echo,psid=echo?ev.recipient?.id:ev.sender?.id,mid=ev.message?.mid;
  if(!psid||!mid||ev.message?.is_deleted)continue;
  const body=typeof ev.message?.text==="string"?ev.message.text.slice(0,4000):(ev.message?.attachments?.length?"[Attachment]":"");
  if(!body)continue;
  const stamp=ev.timestamp?new Date(ev.timestamp).toISOString():new Date().toISOString();
  const {error:upErr}=await db.from("messenger_conversations").upsert({customer_psid:String(psid)},{onConflict:"customer_psid",ignoreDuplicates:true});
  if(upErr){console.error("Messenger conversation upsert failed",upErr.message);continue;}
  const {data:c,error:cErr}=await db.from("messenger_conversations").select("id").eq("customer_psid",String(psid)).single();
  if(cErr||!c)continue;
  const {data:inserted,error:mErr}=await db.from("messenger_messages").insert({conversation_id:c.id,meta_message_id:String(mid),direction:echo?"outbound":"inbound",message_text:body,message_type:ev.message?.attachments?.length?"attachment":"text",delivery_status:"received",created_at:stamp}).select("id").maybeSingle();
  if(mErr&&mErr.code!=="23505"){console.error("Messenger message insert failed",mErr.message);continue;}
  if(!inserted)continue;
  await db.from("messenger_conversations").update({last_message:body.slice(0,500),last_message_at:stamp,...(!echo?{unread_count:1}:{})}).eq("id",c.id);
  if(!echo){
   const {data:n,error:nErr}=await db.from("notifications").insert({category:"operations",event_type:"new_messenger_message",title:"New Messenger message",message:body.slice(0,140),reference_type:"messenger_conversation",reference_id:c.id,event_key:"messenger:"+String(mid)}).select("id").maybeSingle();
   if(n?.id){const {data:profiles}=await db.from("user_profiles").select("auth_user_id").eq("active",true).not("auth_user_id","is",null);if(profiles?.length)await db.from("notification_recipients").upsert(profiles.map((p:any)=>({notification_id:n.id,user_id:p.auth_user_id})),{onConflict:"notification_id,user_id",ignoreDuplicates:true});}
   if(nErr&&nErr.code!=="23505")console.error("Messenger notification insert failed",nErr.message);
  }
 }
 return json({received:true});
});
