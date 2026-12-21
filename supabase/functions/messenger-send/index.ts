import { createClient } from "npm:@supabase/supabase-js@2.95.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\s+/i,"");
 if(!token||token===auth)return json({error:"Sign-in required."},401);
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,pageToken=Deno.env.get("META_PAGE_ACCESS_TOKEN")||"";
 if(!anon||!service||!pageToken)return json({error:"Messenger sending is not configured."},503);
 const userDb=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:u,error:uErr}=await userDb.auth.getUser(token);if(uErr||!u.user)return json({error:"Invalid session."},401);
 const {data:p,error:pErr}=await userDb.from("user_profiles").select("active").eq("auth_user_id",u.user.id).maybeSingle();if(pErr||!p?.active)return json({error:"Active POS account required."},403);
 let body:any;try{body=await req.json();}catch{return json({error:"Invalid request."},400);}
 const conversationId=String(body.conversation_id||""),message=typeof body.message==="string"?body.message.trim():"";
 if(!conversationId||!message||message.length>2000)return json({error:"Choose a conversation and enter a message (max 2,000 characters)."},400);
 const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:c,error:cErr}=await db.from("messenger_conversations").select("id,customer_psid").eq("id",conversationId).single();if(cErr||!c)return json({error:"Conversation not found."},404);
 const version=Deno.env.get("META_GRAPH_API_VERSION")||"v24.0";
 const res=await fetch("https://graph.facebook.com/"+version+"/me/messages?access_token="+encodeURIComponent(pageToken),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({recipient:{id:c.customer_psid},messaging_type:"RESPONSE",message:{text:message}})});
 const result=await res.json().catch(()=>({}));if(!res.ok||result.error)return json({error:result.error?.message||"Meta could not send the message."},502);
 const {error:saveErr}=await db.from("messenger_messages").insert({conversation_id:conversationId,meta_message_id:result.message_id||null,direction:"outbound",message_text:message,message_type:"text",delivery_status:"sent",sent_by:u.user.id});
 if(saveErr)console.error("Could not persist outbound message",saveErr.message);
 await db.from("messenger_conversations").update({last_message:message.slice(0,500),last_message_at:new Date().toISOString()}).eq("id",conversationId);
 return json({sent:true});
});
