(() => {
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const senderName=c=>c?.customer_name||("Customer "+String(c?.customer_psid||"").slice(-5));
 const avatar=(c,size=38)=>c?.customer_profile_pic
  ? '<img src="'+esc(c.customer_profile_pic)+'" alt="" referrerpolicy="no-referrer" style="width:'+size+'px;height:'+size+'px;flex:0 0 '+size+'px;border-radius:50%;object-fit:cover;background:#eee">'
  : '<span aria-hidden="true" style="width:'+size+'px;height:'+size+'px;flex:0 0 '+size+'px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#eee;color:#666;font-size:'+Math.round(size*.42)+'px">●</span>';
 let db,user,profile,channel,activeId=null,conversations=[],orders=[];
 function ensureUI(){
  if(!document.getElementById("hibi-messenger-nav")){
   const host=document.querySelector('#app .topbar-right');
   if(host){const b=document.createElement("button");b.id="hibi-messenger-nav";b.type="button";b.className="hibi-messenger-action";b.dataset.page="messenger";b.dataset.permission="orders";b.title="Messages";b.setAttribute("aria-label","Messages");b.innerHTML='<span aria-hidden="true">✉</span>';b.addEventListener("click",()=>{if(typeof goToPage==="function")goToPage("messenger");});host.insertBefore(b,host.querySelector("#logout-btn")||null);}
  }
  if(!document.getElementById("page-messenger")){
   const p=document.createElement("div");p.className="page";p.id="page-messenger";
   p.innerHTML='<div class="page-scroll" style="height:100%;display:flex;flex-direction:column;min-height:0"><div class="page-title"><div><h1>Messenger</h1><div class="psub">Facebook Page conversations</div></div><button class="icon-btn" id="hibi-messenger-refresh">Refresh</button></div><div id="hibi-messenger-layout" style="display:grid;grid-template-columns:minmax(250px,330px) minmax(0,1fr);gap:14px;flex:1;min-height:0"><section class="card" id="hibi-messenger-list" style="overflow:auto"></section><section class="card" style="display:flex;flex-direction:column;min-height:0;overflow:hidden"><div id="hibi-messenger-thread-head" style="padding:16px;border-bottom:1px solid var(--line);font-weight:700">Select a conversation</div><div id="hibi-messenger-order-link" style="display:none;padding:10px 14px;border-bottom:1px solid var(--line);gap:8px;align-items:center"><select id="hibi-messenger-order-select" style="flex:1;min-width:0;padding:8px;border:1px solid var(--line);border-radius:8px"></select><button type="button" class="icon-btn" id="hibi-messenger-link-btn">Link order</button></div><div id="hibi-messenger-thread" style="padding:16px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:9px"><div class="empty-state">Choose a customer to view the conversation.</div></div><form id="hibi-messenger-reply" style="display:flex;gap:8px;padding:12px;border-top:1px solid var(--line)"><input id="hibi-messenger-input" maxlength="2000" placeholder="Write a reply…" style="flex:1;min-width:0;padding:12px;border:1px solid var(--line);border-radius:10px" disabled><button class="btn btn-primary" id="hibi-messenger-send" disabled>Send</button></form></section></div></div>';
   document.getElementById("app")?.appendChild(p);
   document.getElementById("hibi-messenger-refresh")?.addEventListener("click",loadConversations);
   document.getElementById("hibi-messenger-reply")?.addEventListener("submit",sendReply);
   document.getElementById("hibi-messenger-link-btn")?.addEventListener("click",linkOrder);
   document.getElementById("hibi-messenger-list")?.addEventListener("click",e=>{const r=e.target.closest("[data-conversation]");if(r)openConversation(r.dataset.conversation);});
  }
 }
 async function loadConversations(){
  if(!db)return;const el=document.getElementById("hibi-messenger-list");
  const {data,error}=await db.from("messenger_conversations").select("id,customer_psid,customer_name,customer_profile_pic,last_message,last_message_at,unread_count,linked_order_id").order("last_message_at",{ascending:false}).limit(100);
  if(error){if(el)el.innerHTML='<div class="empty-state">Could not load Messenger. Confirm the inbox migration is applied.</div>';return;}
  conversations=data||[];renderList();if(activeId&&conversations.some(c=>c.id===activeId)){loadMessages(activeId);renderOrderLink();renderThreadHead();}
 }
 function renderList(){
  const el=document.getElementById("hibi-messenger-list");if(!el)return;
  el.innerHTML=conversations.length?conversations.map(c=>'<button type="button" data-conversation="'+esc(c.id)+'" style="width:100%;display:flex;align-items:center;gap:11px;text-align:left;padding:13px;border:0;border-bottom:1px solid var(--line);background:'+(activeId===c.id?'#f4f5ef':'#fff')+'">'+avatar(c,40)+'<span style="display:block;min-width:0;flex:1"><span style="display:flex;justify-content:space-between;gap:8px"><strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(senderName(c))+'</strong>'+(c.unread_count?'<span class="status-badge status-New">'+c.unread_count+'</span>':'')+'</span><span style="display:block;font-size:12px;color:var(--text-dim);margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(c.last_message)+'</span><span style="display:block;font-size:10px;color:var(--text-dim);margin-top:5px">'+new Date(c.last_message_at).toLocaleString("en-PH",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+'</span></span></button>').join(""):'<div class="empty-state">No Messenger conversations yet.</div>';
 }
 function renderThreadHead(){
  const c=conversations.find(x=>x.id===activeId),head=document.getElementById("hibi-messenger-thread-head");if(!head)return;
  head.innerHTML='<div style="display:flex;align-items:center;gap:11px">'+avatar(c,42)+'<span>'+esc(senderName(c))+'</span></div>';
 }
 async function openConversation(id){
  activeId=id;renderList();renderOrderLink();renderThreadHead();
  document.getElementById("hibi-messenger-input").disabled=false;document.getElementById("hibi-messenger-send").disabled=false;
  await loadMessages(id);await db.from("messenger_conversations").update({unread_count:0}).eq("id",id);
  conversations=conversations.map(x=>x.id===id?{...x,unread_count:0}:x);renderList();
 }
 async function renderOrderLink(){
  const box=document.getElementById("hibi-messenger-order-link");if(!box)return;
  if(profile?.role!=="superuser"){box.style.display="none";return;}
  box.style.display="flex";if(!orders.length){const {data}=await db.from("pos_orders").select("id,order_code,order_number,created_at").order("created_at",{ascending:false}).limit(100);orders=data||[];}
  const c=conversations.find(x=>x.id===activeId);const sel=document.getElementById("hibi-messenger-order-select");
  sel.innerHTML='<option value="">No linked order</option>'+orders.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.order_code||("HIBI-"+o.order_number))+' · '+new Date(o.created_at).toLocaleDateString("en-PH")+"</option>").join("");sel.value=c?.linked_order_id||"";
  document.getElementById("hibi-messenger-link-btn").textContent=c?.linked_order_id?"Update link":"Link order";
 }
 async function linkOrder(){const sel=document.getElementById("hibi-messenger-order-select");if(!activeId||!sel)return;const {data,error}=await db.functions.invoke("messenger-link-order",{body:{conversation_id:activeId,order_id:sel.value||null}});if(error||data?.error){alert(data?.error||error?.message||"Could not link order.");return;}conversations=conversations.map(c=>c.id===activeId?{...c,linked_order_id:sel.value||null}:c);renderOrderLink();}
 async function loadMessages(id){
  const {data,error}=await db.from("messenger_messages").select("id,direction,message_text,created_at").eq("conversation_id",id).order("created_at",{ascending:true}).limit(300);if(error)return;
  const el=document.getElementById("hibi-messenger-thread");el.innerHTML=(data||[]).length?(data||[]).map(m=>'<div style="max-width:78%;align-self:'+(m.direction==="outbound"?'flex-end':'flex-start')+';background:'+(m.direction==="outbound"?'#edf2e8':'#f5f2eb')+';border-radius:13px;padding:10px 12px"><div style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(m.message_text)+'</div><div style="font-size:10px;color:var(--text-dim);margin-top:5px">'+new Date(m.created_at).toLocaleString("en-PH",{hour:"numeric",minute:"2-digit"})+'</div></div>').join(""):'<div class="empty-state">No messages in this conversation.</div>';el.scrollTop=el.scrollHeight;
 }
 async function sendReply(e){
  e.preventDefault();const input=document.getElementById("hibi-messenger-input"),button=document.getElementById("hibi-messenger-send"),message=input.value.trim();if(!activeId||!message)return;button.disabled=true;
  try{const {data,error}=await db.functions.invoke("messenger-send",{body:{conversation_id:activeId,message}});if(error||data?.error)throw new Error(data?.error||error?.message||"Message could not be sent.");input.value="";await loadMessages(activeId);await loadConversations();}
  catch(err){alert(err.message||"Message could not be sent.");}finally{button.disabled=false;}
 }
 function start(client,currentUser,currentProfile){stop();db=client;user=currentUser;profile=currentProfile;if(!db||!user?.id)return;ensureUI();loadConversations();channel=db.channel("hibi-messenger-"+user.id).on("postgres_changes",{event:"*",schema:"public",table:"messenger_messages"},p=>{if(p.new?.conversation_id===activeId)loadMessages(activeId);loadConversations();}).on("postgres_changes",{event:"*",schema:"public",table:"messenger_conversations"},loadConversations).subscribe();}
 function stop(){if(channel&&db)db.removeChannel(channel);channel=null;activeId=null;conversations=[];orders=[];profile=null;db=null;}
 window.HibiMessenger={start,stop,openConversation,refresh:loadConversations};
 window.addEventListener("resize",()=>{const l=document.getElementById("hibi-messenger-layout");if(l)l.style.gridTemplateColumns=innerWidth<760?"1fr":"minmax(250px,330px) minmax(0,1fr)";});
})();