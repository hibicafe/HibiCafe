import { createClient } from "npm:@supabase/supabase-js@2.95.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\\s+/i,"");
 if(!token||token===auth)return json({error:"Sign-in required."},401);
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||"";
 const userDb=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:u,error:uErr}=await userDb.auth.getUser(token);if(uErr||!u.user)return json({error:"Invalid session."},401);
 const {data:p,error:pErr}=await userDb.from("user_profiles").select("active,role").eq("auth_user_id",u.user.id).maybeSingle();
 if(pErr||!p?.active||p.role!=="superuser")return json({error:"Superuser access required."},403);
 let body:any;try{body=await req.json();}catch{return json({error:"Invalid request."},400);}
 const conversationId=String(body.conversation_id||""),orderId=body.order_id?String(body.order_id):null;
 if(!conversationId)return json({error:"Conversation is required."},400);
 const db=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 if(orderId){const {data:o,error:oErr}=await db.from("pos_orders").select("id").eq("id",orderId).maybeSingle();if(oErr||!o)return json({error:"Order not found."},404);}
 const {error}=await db.from("messenger_conversations").update({linked_order_id:orderId}).eq("id",conversationId);
 if(error)return json({error:"Could not link this order."},500);
 return json({linked:true});
});
