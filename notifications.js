/* Hibi Cafe POS notification center. Loaded after the main Supabase client is defined. */
(()=> {
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const categoryLabel={orders:'Online orders',inventory:'Stock',operations:'Messages'};
  let client=null,user=null,channel=null,items=[],filter='all',panel=null,bell=null,seen=new Set(),audio=null;
  const isRelevantItem=x=>{const n=x.notification||{};return (n.category==='orders'&&n.event_type==='new_order')||(n.category==='operations'&&n.event_type==='new_messenger_message')||(n.category==='inventory'&&['ingredient_out_of_stock','ingredient_low_stock','warehouse_stock_available'].includes(n.event_type));};
  const unread=()=>items.filter(x=>!x.is_read&&isRelevantItem(x)).length;
  function sound(){
    try{
      const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
      audio=audio||new Ctx();if(audio.state==='suspended')audio.resume();
      const now=audio.currentTime;
      [660,880].forEach((hz,i)=>{const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,now+i*.12);g.gain.exponentialRampToValueAtTime(.11,now+i*.12+.02);g.gain.exponentialRampToValueAtTime(.0001,now+i*.12+.16);o.connect(g);g.connect(audio.destination);o.start(now+i*.12);o.stop(now+i*.12+.18)});
    }catch(e){console.warn('Notification sound unavailable',e)}
  }
  function ensureUi(){
    if(document.getElementById('hibi-notification-bell'))return;
    const host=document.querySelector('.topbar-right');if(!host)return;
    const style=document.createElement('style');style.id='hibi-notification-css';style.textContent=`
      #hibi-notification-bell{position:relative;display:inline-flex;align-items:center;justify-content:center;width:38px;height:36px;border:1px solid rgba(255,255,255,.16);border-radius:10px;background:rgba(255,255,255,.08);color:#fff;font-size:18px}
      #hibi-notification-bell:hover{background:rgba(255,255,255,.16)}
      #hibi-notification-count{position:absolute;right:-5px;top:-6px;min-width:17px;height:17px;padding:0 4px;border-radius:20px;background:#C43D32;color:#fff;font-size:10px;font-weight:800;line-height:17px;text-align:center}
      #hibi-notification-panel{position:fixed;z-index:2000;top:64px;right:18px;width:min(420px,calc(100vw - 24px));max-height:min(680px,calc(100vh - 82px));overflow:hidden;background:#fff;color:#2d3028;border:1px solid #e4e6df;border-radius:15px;box-shadow:0 18px 55px rgba(0,0,0,.2);display:none}
      #hibi-notification-panel.open{display:flex;flex-direction:column}
      .hibi-notif-head{padding:16px 17px 12px;border-bottom:1px solid #eceee8;display:flex;justify-content:space-between;align-items:center}
      .hibi-notif-head strong{font-size:16px}.hibi-notif-action{border:0;background:transparent;color:#586746;font-size:11px;font-weight:700;cursor:pointer}
      .hibi-notif-filters{display:flex;gap:6px;padding:10px 14px;overflow:auto;border-bottom:1px solid #f0f1ed}
      .hibi-notif-filter{white-space:nowrap;border:1px solid #e5e8df;background:#fff;color:#68705f;border-radius:20px;padding:6px 10px;font-size:11px;font-weight:650;cursor:pointer}
      .hibi-notif-filter.active{background:#39452f;color:#fff;border-color:#39452f}
      .hibi-notif-list{overflow:auto;min-height:100px}
      .hibi-notif-row{display:flex;gap:11px;padding:13px 15px;border-bottom:1px solid #f0f1ed;cursor:pointer;align-items:flex-start}
      .hibi-notif-row:hover{background:#f8f9f6}.hibi-notif-row.unread{background:#f5f7f1}
      .hibi-notif-icon{width:34px;height:34px;flex:0 0 34px;display:grid;place-items:center;background:#edf1e8;border-radius:10px;font-size:16px}
      .hibi-notif-copy{min-width:0;flex:1}.hibi-notif-title{font-size:12px;font-weight:750;line-height:1.4}.hibi-notif-message{font-size:11px;color:#6e7468;line-height:1.45;margin-top:3px;overflow-wrap:anywhere}
      .hibi-notif-meta{font-size:10px;color:#93988d;margin-top:6px}.hibi-notif-dot{width:7px;height:7px;border-radius:50%;background:#60764b;margin-top:5px;flex:0 0 7px}
      .hibi-notif-empty{padding:35px 15px;text-align:center;color:#92978c;font-size:12px}
      .hibi-notif-footer{padding:10px 15px;border-top:1px solid #eceee8;display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#92978c}
      .hibi-notif-enable{padding:10px 14px;background:#f8f9f6;border-bottom:1px solid #eceee8;font-size:11px;color:#656d5a;display:flex;align-items:center;justify-content:space-between;gap:8px}
      .hibi-notif-enable button{border:0;background:#39452f;color:#fff;border-radius:7px;padding:7px 9px;font-size:10px;font-weight:700;cursor:pointer}
      @media(max-width:560px){#hibi-notification-panel{right:8px;top:58px;width:calc(100vw - 16px)}}
    `;document.head.appendChild(style);
    bell=document.createElement('button');bell.id='hibi-notification-bell';bell.type='button';bell.title='Notifications';bell.setAttribute('aria-label','Notifications');bell.innerHTML='🔔<span id="hibi-notification-count" style="display:none"></span>';
    host.insertBefore(bell,host.querySelector('#logout-btn')||host.firstChild);
    panel=document.createElement('section');panel.id='hibi-notification-panel';panel.setAttribute('aria-label','Notifications');document.body.appendChild(panel);
    bell.addEventListener('click',()=>{panel.classList.toggle('open');if(panel.classList.contains('open'))render()});
    document.addEventListener('click',e=>{const path=e.composedPath?.()||[];const inside=path.includes(panel)||path.includes(bell)||panel?.contains(e.target)||bell?.contains(e.target);if(panel?.classList.contains('open')&&!inside)panel.classList.remove('open')});
    document.addEventListener('visibilitychange',()=>{});
  }
  function dateLabel(v){const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleString('en-PH',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
  function iconFor(c){return ({orders:'🛍',inventory:'📦',cash:'₱',operations:'🗓',administration:'⚙',system:'ⓘ'})[c]||'•'}
  function isRelevant(x){const n=x.notification||{};return (n.category==='orders'&&n.event_type==='new_order')||(n.category==='operations'&&n.event_type==='new_messenger_message')||(n.category==='inventory'&&['ingredient_out_of_stock','ingredient_low_stock','warehouse_stock_available'].includes(n.event_type));}
  function render(){
    if(!panel)return;
    const relevant=items.filter(isRelevant);
    const shown=relevant.filter(x=>filter==='all'||(filter==='unread'&&!x.is_read)||(filter==='orders'&&x.notification?.category==='orders')||(filter==='messages'&&x.notification?.event_type==='new_messenger_message')||(filter==='stock'&&x.notification?.category==='inventory'));
    const allow=typeof Notification!=='undefined'&&Notification.permission==='default';
    panel.innerHTML='<div class="hibi-notif-head"><strong>Notifications'+(unread()?' · '+unread()+' unread':'')+'</strong><button class="hibi-notif-action" id="hibi-mark-all">Mark all as read</button></div>'+
      (allow?'<div class="hibi-notif-enable"><span>Enable desktop notifications on this device.</span><button id="hibi-enable-browser">Enable</button></div>':'')+
      '<div class="hibi-notif-filters">'+[['all','All'],['unread','Unread'],['orders','Online orders'],['messages','Messages'],['stock','Stocks']].map(([v,l])=>'<button class="hibi-notif-filter '+(filter===v?'active':'')+'" data-filter="'+v+'">'+l+'</button>').join('')+'</div>'+
      '<div class="hibi-notif-list">'+(shown.length?shown.map(x=>{const n=x.notification||{};return '<div class="hibi-notif-row '+(!x.is_read?'unread':'')+'" data-notification="'+x.id+'"><div class="hibi-notif-icon">'+iconFor(n.category)+'</div><div class="hibi-notif-copy"><div class="hibi-notif-title">'+esc(n.title)+'</div><div class="hibi-notif-message">'+esc(n.message)+'</div><div class="hibi-notif-meta">'+esc(n.event_type==='new_messenger_message'?'Messages':categoryLabel[n.category]||'Notification')+' · '+dateLabel(n.created_at)+'</div></div>'+(!x.is_read?'<span class="hibi-notif-dot"></span>':'')+'</div>'}).join(''):'<div class="hibi-notif-empty">You’re all caught up.</div>')+'</div>'+
      '<div class="hibi-notif-footer"><span>Showing the last 30 days</span><span>'+relevant.length+' notifications</span></div>';
    panel.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render()});
    panel.querySelector('#hibi-mark-all')?.addEventListener('click',markAll);
    panel.querySelector('#hibi-enable-browser')?.addEventListener('click',enableBrowser);
    panel.querySelectorAll('[data-notification]').forEach(b=>b.onclick=()=>openNotification(b.dataset.notification));
    const count=document.getElementById('hibi-notification-count');if(count){const n=unread();count.textContent=n>99?'99+':String(n);count.style.display=n?'block':'none'}
  }
  async function fetchItems(){
    const {data,error}=await client.from('notification_recipients').select('id,notification_id,is_read,delivered_at,notification:notifications(id,category,event_type,title,message,reference_type,reference_id,created_at)').eq('user_id',user.id).gte('delivered_at',new Date(Date.now()-30*86400000).toISOString()).order('delivered_at',{ascending:false}).limit(100);
    if(error){console.warn('Notification history unavailable:',error.message);return}
    items=data||[];render();
  }
  async function fetchOne(id){
    const {data,error}=await client.from('notification_recipients').select('id,notification_id,is_read,delivered_at,notification:notifications(id,category,event_type,title,message,reference_type,reference_id,created_at)').eq('id',id).eq('user_id',user.id).maybeSingle();
    if(error||!data||seen.has(id))return;
    seen.add(id);items.unshift(data);items=items.slice(0,100);render();sound();
    if(document.hidden&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
      const n=data.notification||{};const notice=new Notification(n.title||'Hibi Cafe POS',{body:n.message||'',tag:n.id||id});
      notice.onclick=()=>{window.focus();openNotification(id)};
    }
  }
  async function markAll(){
    const ids=items.filter(x=>!x.is_read&&isRelevantItem(x)).map(x=>x.id);if(!ids.length)return;
    const {error}=await client.from('notification_recipients').update({is_read:true,read_at:new Date().toISOString()}).in('id',ids).eq('user_id',user.id);
    if(error){console.warn(error.message);return}items.forEach(x=>{x.is_read=true});render();
  }
  async function openNotification(id){
    const x=items.find(v=>v.id===id);if(!x)return;
    if(!x.is_read){const {error}=await client.from('notification_recipients').update({is_read:true,read_at:new Date().toISOString()}).eq('id',id).eq('user_id',user.id);if(!error)x.is_read=true}
    panel.classList.remove('open');render();
    const n=x.notification||{};
    if(n.reference_type==='messenger_conversation'&&typeof goToPage==='function'){goToPage('messenger');window.HibiMessenger?.openConversation(n.reference_id)}
    else if(n.reference_type==='order'&&typeof goToPage==='function')goToPage('orders');
    else if(n.reference_type==='inventory_item'&&typeof goToPage==='function')goToPage('inventory-store');
    else if(n.reference_type==='cash_shift'||n.reference_type==='reconciliation'){if(typeof goToPage==='function')goToPage('dashboard')}
  }
  async function enableBrowser(){
    if(typeof Notification==='undefined'){alert('This browser does not support desktop notifications.');return}
    const permission=await Notification.requestPermission();render();
    if(permission==='granted')new Notification('Hibi Cafe POS',{body:'Desktop notifications are enabled.'});
  }
  function stop(){if(channel){client.removeChannel(channel);channel=null}if(panel)panel.classList.remove('open');items=[];seen.clear()}
  function start(supabase,userData){
    stop();client=supabase;user=userData;if(!client||!user?.id)return;
    ensureUi();client.rpc('hibi_cleanup_old_notifications').then(({error})=>{if(error)console.warn('Notification cleanup unavailable:',error.message);return fetchItems()}).catch(e=>{console.warn('Notification cleanup unavailable:',e.message);fetchItems()});
    channel=client.channel('hibi-notifications-'+user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'notification_recipients',filter:'user_id=eq.'+user.id},payload=>fetchOne(payload.new.id)).subscribe();
  }
  window.HibiNotifications={start,stop,refresh:fetchItems};
})();