/* Hibi Cafe Inventory UI — Phase 1. Loaded only on the feature branch. */
(()=>{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('en-PH',{maximumFractionDigits:3});
const consumptionOptions=[['g','Grams (g)','mass'],['ml','Milliliters (ml)','volume'],['pc','Pieces (pc)','count'],['kg','Kilograms (kg) · legacy','mass'],['L','Liters (L) · legacy','volume']];
const purchaseOptions=[['g','Grams (g)','mass',1],['kg','Kilograms (kg)','mass',1000],['ml','Milliliters (ml)','volume',1],['L','Liters (L)','volume',1000],['pc','Pieces (pc)','count',1],['bottle','Bottle','volume',null],['carton','Carton','volume',null],['bag','Bag','mass',null],['pack','Pack','count',null],['tray','Tray','count',null],['box','Box','count',null],['jar','Jar','volume',null],['sachet','Sachet','mass',null],['can','Can','volume',null],['tin','Tin','volume',null],['case','Case','count',null],['bundle','Bundle','count',null]];
const unitFamily=u=>({g:'mass',kg:'mass',ml:'volume',L:'volume',pc:'count',bottle:'volume',carton:'volume',bag:'mass',pack:'count',tray:'count',box:'count',jar:'volume',sachet:'mass',can:'volume',tin:'volume',case:'count',bundle:'count'})[u]||'count';
const unitLabel=u=>({g:'g',kg:'kg',ml:'ml',L:'L',pc:'pc',bottle:'bottle',carton:'carton',bag:'bag',pack:'pack',tray:'tray',box:'box',jar:'jar',sachet:'sachet',can:'can',tin:'tin',case:'case',bundle:'bundle'})[u]||u;
const unitLabelForQty=(u,q)=>{const n=Number(q);if(n===1)return unitLabel(u);return ({pc:'pieces',bottle:'bottles',carton:'cartons',bag:'bags',pack:'packs',tray:'trays',box:'boxes',jar:'jars',sachet:'sachets',can:'cans',tin:'tins',case:'cases',bundle:'bundles'})[u]||unitLabel(u)};
const consumptionUnit=item=>item.consumption_unit||item.base_unit||'g';
const purchaseUnit=item=>item.purchase_unit||item.stock_unit||consumptionUnit(item);
const purchaseFactor=item=>Number(item.purchase_conversion_to_base??item.conversion_to_base??1);
const displayQty=(item,q)=>fmt(q/purchaseFactor(item));
const displayUnit=item=>unitLabel(purchaseUnit(item));
const formatBalance=item=>{const qty=item.quantity_on_hand/purchaseFactor(item);return fmt(qty)+' '+unitLabelForQty(purchaseUnit(item),qty)};
const standardFactor=(purchase,consumption)=>{const p=purchaseOptions.find(x=>x[0]===purchase),c=consumptionOptions.find(x=>x[0]===consumption);if(!p||!c||p[2]!==c[2]||p[3]===null)return null;const base={mass:{g:1,kg:1000},volume:{ml:1,L:1000},count:{pc:1}}[p[2]];return base[purchase]/base[consumption]};
let rows=[],cats=[],filter='all',query='',stockFilter='all',sortColumn='name',sortDirection='asc';
const stockStatus=x=>Number(x.quantity_on_hand)<=0?'out':Number(x.quantity_on_hand)<=Number(x.minimum_stock)*purchaseFactor(x)?'low':'in';
let currentInventoryView='overview',currentWorkspace='inventory';
function root(){return $('inventory-content');}
function inventoryTabBar(){return '';}
function bindInventoryTabs(){}
function openInventoryView(content,active='movement',hostOverride=null,section='inventory'){
 const host=hostOverride||root();if(!host)return;
 const parsed=document.createElement('div');parsed.innerHTML=content;
 // Keep the page's own heading in one place; do not duplicate it in a second workspace header.
 // Remove any legacy internal workspace navigation that can appear inside these subpages.
 parsed.querySelectorAll('.inv-workspace-tabs,.inv-subnav,.inv-internal-nav,.recipe-workspace-nav').forEach(node=>node.remove());
 host.innerHTML='<div class="inv-wrap inv-workspace"><div class="inv-page-content">'+parsed.innerHTML+'</div></div>';
}
function closeInventoryView(){
 if(currentWorkspace==='menu'){currentWorkspace='menu';if(typeof renderMenuMgmt==='function')renderMenuMgmt();return;}
 if(currentInventoryView==='movement'||currentInventoryView==='movements')historyModal();
 else if(currentInventoryView==='counts')stockCountHistoryModal();
 else if(currentInventoryView==='warehouse')warehouseModal();
 else if(currentInventoryView==='categories'&&isSuperuser())categoryModal();
 else render();
}
function css(){if($('inventory-css'))return;const st=document.createElement('style');st.id='inventory-css';st.textContent=`#page-inventory{background:#fff}.inv-wrap{width:100%;padding:26px 30px;overflow:auto;background:#fff;color:#292929}.inv-head{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}.inv-head h1{font-size:26px;margin:0}.inv-sub{color:#777;font-size:13px;margin-top:5px}.inv-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:22px 0}.inv-stat{border:1px solid #e8e8e4;border-radius:12px;padding:16px}.inv-stat strong{display:block;font-size:24px}.inv-stat span{font-size:12px;color:#777}.inv-tools{display:flex;gap:9px;flex-wrap:wrap;margin:16px 0}.inv-tools input,.inv-tools select{border:1px solid #ddd;border-radius:9px;padding:10px 12px;background:white}.inv-table{width:100%;border-collapse:collapse;font-size:13px}.inv-table th,.inv-table td{text-align:left;padding:13px 10px;border-bottom:1px solid #eee}.inv-table th{color:#777;font-weight:600;background:#fafaf8}.inv-pill{display:inline-block;border-radius:20px;padding:4px 9px;background:#edf6ef;color:#28633a;font-size:11px}.inv-pill.low{background:#fff3df;color:#8a5a11}.inv-pill.out{background:#fde9e7;color:#9c3028}.inv-empty{padding:35px;text-align:center;color:#888;border:1px dashed #ddd;border-radius:12px}.inv-btn{border:0;border-radius:9px;padding:10px 14px;background:#252525;color:white;font-weight:600;cursor:pointer}.inv-btn.secondary{background:#f1f1ee;color:#333}.inv-btn:disabled{opacity:.5}.inv-modal-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.inv-modal-grid label{font-size:12px;color:#666;display:block;margin-bottom:5px}.inv-modal-grid input,.inv-modal-grid select,.inv-modal-grid textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #ddd;border-radius:8px;background:#fff}.inv-modal-grid .wide{grid-column:1/-1}.inv-page-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-bottom:18px;margin-bottom:22px;border-bottom:1px solid #e9e9e5}.inv-crumb{font-size:10px;font-weight:800;letter-spacing:1.4px;color:#9a866e}.inv-page-heading{font-size:20px;font-weight:750;margin-top:4px;color:#292929}.inv-page-content{max-width:1500px;margin:0 auto}.inv-page-content .modal-head{margin:0 0 18px;padding:0}.inv-page-content .modal-head h3{font-size:23px;margin:0 0 6px;color:#292929}.inv-page-content .msub{font-size:13px;color:#777;line-height:1.5}.inv-page-content .modal-body{padding:0;margin:0 0 22px;max-height:none;overflow:visible}.inv-page-content .modal-foot{display:flex;justify-content:flex-end;gap:9px;padding:16px 0 0;border-top:1px solid #eee;position:sticky;bottom:0;background:#fff}.inv-page-content .inv-modal-grid{max-width:1050px}.inv-page-content .inv-table{min-width:760px}.inv-page-content .inv-table th{position:sticky;top:0;z-index:1}.inv-page-content .inv-empty{max-width:100%}.inv-page-content input,.inv-page-content select,.inv-page-content textarea{font:inherit}
 .inv-workspace-tools{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin:0 0 16px;padding:13px;background:#fff;border:1px solid #e6e9e1;border-radius:12px}
 .inv-workspace-tools input,.inv-workspace-tools select{min-height:39px;padding:9px 11px;border:1px solid #dfe3d9;border-radius:8px;background:#fff;min-width:150px}
 .inv-workspace-tools input[type=date]{min-width:145px}.inv-result-count{font-size:11px;color:#858a7f;margin-left:auto}
 .inv-wrap.inv-workspace{max-width:none;width:100%;box-sizing:border-box;padding:24px 30px 40px;background:#F8F9F6;min-height:100%;overflow:visible}
 .inv-workspace-top{margin-bottom:15px}.inv-workspace-top .inv-page-subtitle{font-size:13px;color:#777;line-height:1.5;margin-top:5px;max-width:900px}.inv-workspace-top .inv-crumb{font-size:10px;letter-spacing:.12em;font-weight:800;color:#8a907f}.inv-page-heading{font-size:24px;font-weight:750;letter-spacing:-.03em;color:#30372a;margin-top:5px}
 .inv-tabs{display:flex;align-items:center;gap:5px;overflow-x:auto;white-space:nowrap;border-bottom:1px solid #dfe4d9;margin:0 0 20px;padding:0 2px;scrollbar-width:thin}
 .inv-tab{appearance:none;border:0;border-bottom:3px solid transparent;background:transparent;color:#73796c;padding:12px 16px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;margin-bottom:-1px}
 .inv-tab:hover{color:#303a28;background:#f1f4ed}.inv-tab.active{color:#35422b;border-bottom-color:#596b43}
 .inv-page-content{width:100%;max-width:none;min-width:0}.inv-page-content .modal-body{width:100%;max-width:none;box-sizing:border-box}
 .recipe-browser{display:grid;grid-template-columns:minmax(320px,390px) minmax(0,1fr);gap:22px;align-items:start;width:100%;min-width:0}
 .recipe-browser-left,.recipe-browser-right{min-width:0}
 .recipe-product-list{max-height:calc(100vh - 340px);min-height:380px;overflow:auto;padding:10px}
 .recipe-product-card{padding:11px;gap:13px}.recipe-product-thumb{width:58px;height:58px;flex-basis:58px}
 .recipe-product-meta strong{font-size:13px}.recipe-product-meta span{font-size:11px}
 .recipe-detail-head{padding:20px;gap:18px}.recipe-detail-photo{width:116px;height:116px;flex-basis:116px}
 .recipe-detail-head h4{font-size:21px}.recipe-detail-head p{font-size:12px}.recipe-detail-body{padding:22px}
 .recipe-detail-body .recipe-row{grid-template-columns:minmax(220px,1.5fr) minmax(100px,.55fr) minmax(100px,.55fr) minmax(110px,.7fr) 42px!important;gap:12px!important}
 .recipe-detail-body .recipe-row input,.recipe-detail-body .recipe-row select{width:100%;min-width:0;box-sizing:border-box;min-height:42px;padding:9px 10px}
 .recipe-detail-body #recipe-cost-summary>div{padding:20px!important;font-size:13px}
 @media(max-width:1050px){.recipe-browser{grid-template-columns:minmax(270px,320px) minmax(0,1fr);gap:14px}.recipe-detail-body{padding:16px}.recipe-detail-body .recipe-row{grid-template-columns:minmax(150px,1.4fr) minmax(75px,.6fr) minmax(80px,.6fr) 38px!important}}
 @media(max-width:760px){.inv-wrap.inv-workspace{padding:18px 13px 28px}.inv-page-heading{font-size:21px}.inv-tab{padding:11px 12px;font-size:11px}.recipe-browser{grid-template-columns:1fr}.recipe-product-list{max-height:310px;min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.recipe-detail-head{padding:14px}.recipe-detail-photo{width:76px;height:76px;flex-basis:76px}.recipe-detail-body{padding:14px}.recipe-detail-body .recipe-row{grid-template-columns:minmax(0,1fr) minmax(85px,.45fr) minmax(85px,.45fr) 38px!important;gap:8px!important}}
 @media(max-width:480px){.recipe-product-list{grid-template-columns:1fr}.recipe-detail-body .recipe-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}.recipe-detail-body .recipe-row>div:first-child,.recipe-detail-body .recipe-row .recipe-line-cost{grid-column:1/-1}.inv-tabs{gap:0}.inv-tab{padding-left:10px;padding-right:10px}}
 .recipe-browser-left,.recipe-browser-right{background:#fff;border:1px solid #e5e8e0;border-radius:13px;overflow:hidden;min-width:0}
 .recipe-browser-head{padding:15px;border-bottom:1px solid #edf0e9}.recipe-browser-head strong{display:block;font-size:13px;color:#30372a}
 .recipe-browser-head input,.recipe-browser-head select{width:100%;margin-top:9px;min-height:39px;padding:9px 11px;border:1px solid #dfe3d9;border-radius:8px;background:#fff}
 .recipe-product-list{max-height:690px;overflow:auto;padding:7px}
 .recipe-product-card{width:100%;display:flex;align-items:center;gap:11px;padding:9px;border:1px solid transparent;border-radius:9px;background:#fff;text-align:left;cursor:pointer}
 .recipe-product-card:hover{background:#f7f9f4}.recipe-product-card.active{background:#f0f4eb;border-color:#cbd6bf}
 .recipe-product-thumb{width:48px;height:48px;flex:0 0 48px;border-radius:8px;object-fit:cover;background:#f2f3ef}
 .recipe-product-thumb.placeholder{display:grid;place-items:center;color:#8a907f;font-size:20px}
 .recipe-product-meta{min-width:0;flex:1}.recipe-product-meta strong{display:block;font-size:12px;color:#333a2e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .recipe-product-meta span{display:block;font-size:10px;color:#858a7f;margin-top:4px}
 .recipe-status-badge{display:inline-flex!important;align-items:center;width:max-content;max-width:100%;margin-top:6px!important;padding:3px 7px;border-radius:6px;font-size:9px!important;font-weight:800;letter-spacing:.02em;line-height:1.2}.recipe-status-badge.configured{background:#edf4e9;color:#526b43}.recipe-status-badge.incomplete{background:#fff3e2;color:#95611f}.recipe-status-badge.not-configured{background:#f1f2ef;color:#858a7f}
 .recipe-detail-head{display:flex;gap:15px;align-items:center;padding:16px;border-bottom:1px solid #edf0e9}
 .recipe-detail-photo{width:92px;height:92px;object-fit:cover;border-radius:11px;background:#f2f3ef;flex:0 0 92px}
 .recipe-detail-head h4{font-size:18px;margin:0 0 5px;color:#30372a}.recipe-detail-head p{font-size:11px;color:#858a7f;margin:0}
 .recipe-detail-body{padding:16px}.recipe-size-tabs{display:flex;gap:7px;flex-wrap:wrap;margin:0 0 16px}
 .recipe-size-tab{border:1px solid #dfe4d9;background:#fff;color:#525b49;border-radius:8px;padding:8px 11px;font-size:11px;font-weight:700;cursor:pointer}
 .recipe-size-tab.active{background:#39452d;color:#fff;border-color:#39452d}.recipe-empty{padding:30px 16px;text-align:center;color:#858a7f;font-size:12px}
 .recipe-detail-body .recipe-row{grid-template-columns:minmax(0,1fr) 95px 82px auto!important}
 @media(max-width:850px){.recipe-browser{grid-template-columns:1fr}.recipe-product-list{max-height:300px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.recipe-detail-head{align-items:flex-start}.recipe-detail-photo{width:72px;height:72px;flex-basis:72px}}
 @media(max-width:560px){.recipe-product-list{grid-template-columns:1fr}.recipe-detail-head{gap:10px}.recipe-detail-photo{width:62px;height:62px;flex-basis:62px}.recipe-detail-head h4{font-size:15px}.recipe-detail-body .recipe-row{grid-template-columns:1fr 1fr!important}}
 .inv-page-content .recipe-row{grid-template-columns:minmax(0,1fr) 100px 100px auto!important}.inv-page-content .recipe-row>div{min-width:0}@media(max-width:700px){.inv-wrap{padding:18px 14px}.inv-stats{grid-template-columns:1fr 1fr}.inv-table{min-width:650px}.inv-modal-grid{grid-template-columns:1fr}.inv-page-top{align-items:flex-start;flex-direction:column}.inv-page-content .modal-foot{position:static}.inv-page-content .inv-table{min-width:760px}.inv-page-content .recipe-row{grid-template-columns:1fr 1fr!important}.inv-page-content .recipe-row .recipe-remove{align-self:end}}`;document.head.appendChild(st)}
async function load(){const [a,b]=await Promise.all([supabaseClient.from('inventory_items').select('id,name,supplier,category_id,base_unit,stock_unit,conversion_to_base,consumption_unit,purchase_unit,purchase_conversion_to_base,minimum_stock,purchase_price,stock_notifications_enabled,active').eq('active',true).order('name'),supabaseClient.from('inventory_categories').select('id,name,sort_order,active').eq('active',true).order('sort_order').order('name')]);if(a.error)throw a.error;if(b.error)throw b.error;cats=b.data||[];const bal=await supabaseClient.from('inventory_balances').select('item_id,quantity_on_hand');if(bal.error)throw bal.error;const map=new Map((bal.data||[]).map(x=>[x.item_id,Number(x.quantity_on_hand)]));rows=(a.data||[]).map(x=>({...x,quantity_on_hand:map.get(x.id)||0}));render()}
function inventoryPolishCss(){
 if($('inventory-polish-css'))return;
 const st=document.createElement('style');st.id='inventory-polish-css';
 st.textContent=`
 #page-inventory{background:#F8F9F6}
 #inventory-content{min-height:100%;background:#F8F9F6}
 .inv-wrap.inv-overview{max-width:1600px;margin:0 auto;padding:28px 30px 40px;background:#F8F9F6;color:#292D25}
 .inv-overview .inv-overview-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;flex-wrap:wrap;margin-bottom:22px}
 .inv-overview .inv-title h1{font-family:'IBM Plex Sans',sans-serif;font-size:26px;font-weight:750;letter-spacing:-.035em;margin:0;color:#292D25}
 .inv-overview .inv-title p{font-size:13px;color:#85887F;margin:6px 0 0;line-height:1.5}
 .inv-overview .inv-actions{display:flex;gap:8px;flex-wrap:wrap}
 .inv-overview .inv-btn{border-radius:9px;padding:10px 14px;font-size:12px;font-weight:700;transition:background .15s,border-color .15s,transform .15s}
 .inv-overview .inv-btn:hover{transform:translateY(-1px)}
 .inv-overview .inv-btn:not(.secondary){background:#38422C;color:#fff}
 .inv-overview .inv-btn:not(.secondary):hover{background:#29331F}
 .inv-overview .inv-btn.secondary{background:#fff;color:#4E5545;border:1px solid #DFE3D9}
 .inv-overview .inv-btn.secondary:hover{background:#F1F4EC;border-color:#CCD4C2}
 .inv-overview .inv-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 18px}
 .inv-overview .inv-stat{background:#fff;border:1px solid #E3E7DE;border-radius:13px;padding:17px 19px;box-shadow:0 3px 12px rgba(39,48,31,.035);min-width:0}
 .inv-overview .inv-stat strong{display:block;font-size:25px;line-height:1.2;letter-spacing:-.03em;color:#343D26;font-variant-numeric:tabular-nums}
 .inv-overview .inv-stat span{display:block;margin-top:6px;font-size:11px;font-weight:650;letter-spacing:.01em;color:#74796C}
 .inv-overview .inv-stat:nth-child(3) strong{color:#9A6A2B}
 .inv-overview .inv-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 16px;background:#fff;border:1px solid #E3E7DE;border-radius:13px 13px 0 0}
 .inv-overview .inv-tools{display:flex;align-items:center;gap:9px;flex:1 1 480px;margin:0}
 .inv-overview .inv-search-wrap{position:relative;flex:1 1 260px;min-width:180px}
 .inv-overview .inv-search-wrap input{width:100%;box-sizing:border-box;height:40px;padding:0 13px 0 38px;border:1px solid #E0E3DC;border-radius:9px;background:#FBFCFA;color:#30342C;font:inherit;font-size:13px;outline:none}
 .inv-overview .inv-search-wrap:before{content:'⌕';position:absolute;left:13px;top:7px;color:#828879;font-size:21px;line-height:1}
 .inv-overview .inv-search-wrap input:focus,.inv-overview .inv-tools select:focus{border-color:#8D9A79;box-shadow:0 0 0 3px rgba(119,139,94,.13)}
 .inv-overview .inv-tools select{height:40px;min-width:170px;padding:0 34px 0 12px;border:1px solid #E0E3DC;border-radius:9px;background:#FBFCFA;color:#454A40;font:inherit;font-size:12px}
 .inv-overview .inv-refresh{height:40px}
 .inv-overview .inv-table-panel{background:#fff;border:1px solid #E3E7DE;border-top:0;border-radius:0 0 13px 13px;overflow:hidden;box-shadow:0 3px 12px rgba(39,48,31,.025)}
 .inv-overview .inv-table-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px;border-bottom:1px solid #ECEFE9}
 .inv-overview .inv-table-heading strong{font-size:13px;color:#343D26}
 .inv-overview .inv-table-heading span{font-size:11px;color:#858A7F}
 .inv-overview .inv-table-scroll{width:100%;overflow-x:auto}
 .inv-overview .inv-table{width:100%;min-width:920px;border-collapse:separate;border-spacing:0;font-size:12px}
 .inv-overview .inv-sort-head{display:inline-flex;align-items:center;gap:7px;padding:0;border:0;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap}.inv-overview .inv-sort-head:hover{color:#35422b}.inv-overview .inv-sort-head span{font-size:10px;color:#69745b}.inv-overview .inv-table th{position:static;text-align:left;padding:12px 14px;background:#F5F7F2;color:#72796A;font-size:10px;font-weight:800;letter-spacing:.055em;text-transform:uppercase;border-bottom:1px solid #E7EBE2;white-space:nowrap}
 .inv-overview .inv-table td{padding:13px 14px;border-bottom:1px solid #EEF0EB;color:#50554B;vertical-align:middle;white-space:nowrap}
 .inv-overview .inv-table tbody tr:last-child td{border-bottom:0}
 .inv-overview .inv-table tbody tr:hover td{background:#FBFCF9}
 .inv-overview .inv-table .inv-ingredient-name{font-weight:750;color:#30362B}
 .inv-overview .inv-table .inv-muted{color:#92978D}
 .inv-overview .inv-table .inv-price{font-variant-numeric:tabular-nums;color:#555D4C}
 .inv-overview .inv-pill{padding:5px 9px;border-radius:7px;background:#EDF4E9;color:#526B43;font-size:10px;font-weight:750}
 .inv-overview .inv-pill.low{background:#FFF3E2;color:#95611F}
 .inv-overview .inv-row-actions{display:flex;align-items:center;gap:6px}
 .inv-overview .inv-row-actions .inv-btn{padding:7px 10px;font-size:10px;white-space:nowrap}
 .inv-overview .inv-empty{margin:16px;padding:38px 18px;background:#FBFCFA;border:1px dashed #DDE3D7;border-radius:10px;color:#777E70;font-size:12px}
 @media(max-width:760px){
  .inv-wrap.inv-overview{padding:19px 13px 28px}
  .inv-overview .inv-overview-head{margin-bottom:16px}
  .inv-overview .inv-title h1{font-size:23px}
  .inv-overview .inv-actions{width:100%}
  .inv-overview .inv-actions .inv-btn{flex:1 1 auto}
  .inv-overview .inv-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
  .inv-overview .inv-stat{padding:13px 10px;border-radius:10px}
  .inv-overview .inv-stat strong{font-size:20px}
  .inv-overview .inv-stat span{font-size:9px;line-height:1.35}
  .inv-overview .inv-toolbar{padding:11px;align-items:stretch}
  .inv-overview .inv-tools{flex-basis:100%;display:grid;grid-template-columns:minmax(0,1fr) auto}
  .inv-overview .inv-search-wrap{grid-column:1/-1}
  .inv-overview .inv-tools select{width:100%;min-width:0}
  .inv-overview .inv-refresh{width:100%}
  .inv-overview .inv-table-heading{padding:14px}
 }
 @media(max-width:390px){.inv-overview .inv-stat strong{font-size:18px}.inv-overview .inv-stat span{font-size:8.5px}}
 `;
 document.head.appendChild(st);
}

async function ingredientWorkbook(template=false){
 if(!isSuperuser()){toast('Only superusers can import or export ingredients.');return}
 if(!window.ExcelJS){toast('Excel support is still loading. Refresh the page and try again.');return}
 try{
 const wb=new ExcelJS.Workbook();wb.creator='Hibi Cafe';wb.created=new Date();
 const ws=wb.addWorksheet('Ingredients');
 const headers=['Ingredient ID','Ingredient Name','Category','Consumption Unit','Purchase Unit','Conversion to Consumption Unit','Minimum Stock (Purchase Unit)','Latest Purchase Price (PHP per Purchase Unit)','Active','Supplier','Current Stock (Read Only)'];
 const lists=wb.addWorksheet('Lists');
 const addList=(name,values,col)=>{lists.getCell(1,col).value=name;values.forEach((v,i)=>lists.getCell(i+2,col).value=v);const letter=String.fromCharCode(64+col);wb.definedNames.add("'Lists'!$"+letter+"$2:$"+letter+"$"+(values.length+1),name)};
 addList('CategoryOptions',cats.map(c=>c.name),1);
 addList('ConsumptionUnitOptions',consumptionOptions.map(x=>x[0]),2);
 addList('PurchaseUnitOptions',purchaseOptions.map(x=>x[0]),3);
 lists.getCell('D1').value='ActiveOptions';lists.getCell('D2').value='Yes';lists.getCell('D3').value='No';wb.definedNames.add("'Lists'!$D$2:$D$3",'ActiveOptions');
 lists.state='veryHidden';
 const addValidations=()=>{for(let n=2;n<=500;n++){ws.getCell(n,3).dataValidation={type:'list',allowBlank:false,formulae:['=CategoryOptions'],showErrorMessage:true,errorTitle:'Choose a valid category',error:'Select a category from the dropdown.'};ws.getCell(n,4).dataValidation={type:'list',allowBlank:false,formulae:['=ConsumptionUnitOptions'],showErrorMessage:true,errorTitle:'Choose a valid unit',error:'Select a consumption unit from the dropdown.'};ws.getCell(n,5).dataValidation={type:'list',allowBlank:false,formulae:['=PurchaseUnitOptions'],showErrorMessage:true,errorTitle:'Choose a valid unit',error:'Select a purchase unit from the dropdown.'};ws.getCell(n,6).dataValidation={type:'decimal',operator:'greaterThan',formulae:[0],allowBlank:false,showErrorMessage:true,error:'Enter a number greater than zero.'};ws.getCell(n,7).dataValidation={type:'decimal',operator:'greaterThanOrEqual',formulae:[0],allowBlank:false,showErrorMessage:true,error:'Enter zero or a positive number.'};ws.getCell(n,8).dataValidation={type:'decimal',operator:'greaterThanOrEqual',formulae:[0],allowBlank:true,showErrorMessage:true,error:'Enter a valid non-negative price.'};ws.getCell(n,9).dataValidation={type:'list',formulae:['=ActiveOptions'],allowBlank:true,showErrorMessage:true,error:'Choose Yes or No.'}}};
 ws.addRow(headers);
 ws.views=[{state:'frozen',ySplit:1}];ws.autoFilter={from:'A1',to:'K1'};
 ws.columns=[{width:38},{width:28},{width:22},{width:20},{width:18},{width:28},{width:29},{width:38},{width:12},{width:26},{width:25}];
 const head=ws.getRow(1);head.height=30;head.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF38422C'}};c.alignment={vertical:'middle',wrapText:true}});
 if(template){
  ws.addRow(['','Vanilla syrup',cats[0]?.name||'','ml','bottle',750,1,350,'Yes','Example Supplier','']);
  ws.addRow([]);
  ws.addRow(['INSTRUCTIONS']);ws.getCell('A3').font={bold:true,color:{argb:'FF38422C'}};
  ws.addRow(['Fill one ingredient per row. Keep the header names unchanged.']);
  ws.addRow(['For existing ingredients, keep Ingredient ID to update the exact record. If blank, matching uses Ingredient Name.']);
  ws.addRow(['Use the dropdowns for Category, Consumption Unit, Purchase Unit and Active. Dropdown choices are generated from the current POS setup.']);
  ws.addRow(['Conversion, Minimum Stock and Purchase Price accept numbers only. Conversion must be greater than zero; minimum stock and price must be zero or greater.']);
  ws.addRow(['Conversion = how many consumption units are in one purchase unit (example: 1 bottle = 750 ml).']);
  ws.addRow(['Supplier is optional free text. Current Stock is read-only and ignored during import. Use Stock actions to record opening stock or deliveries so movement history stays accurate.']);
  ws.addRow(['Leave Latest Purchase Price blank if not set. Minimum Stock can be 0.']);
  ws.addRow(['Import validates all rows first and skips rows with errors.']);
 }else{
  const r=await supabaseClient.from('inventory_items').select('id,name,supplier,category_id,consumption_unit,base_unit,purchase_unit,stock_unit,purchase_conversion_to_base,conversion_to_base,minimum_stock,purchase_price,active').eq('active',true).order('name');
  if(r.error){toast('Could not export ingredients: '+r.error.message);return}
  const categoryResult=await supabaseClient.from('inventory_categories').select('id,name');
  if(categoryResult.error){toast('Could not load ingredient categories: '+categoryResult.error.message);return}
  const categoryMap=new Map((categoryResult.data||[]).map(c=>[c.id,c.name]));
  const balances=await supabaseClient.from('inventory_balances').select('item_id,quantity_on_hand');
  if(balances.error){toast('Could not load current stock: '+balances.error.message);return}
  const balanceMap=new Map((balances.data||[]).map(x=>[x.item_id,Number(x.quantity_on_hand)||0]));
  (r.data||[]).forEach(x=>ws.addRow([x.id,x.name,categoryMap.get(x.category_id)||'',x.consumption_unit||x.base_unit||'g',x.purchase_unit||x.stock_unit||x.consumption_unit||'g',Number(x.purchase_conversion_to_base??x.conversion_to_base??1),Number(x.minimum_stock)||0,x.purchase_price==null?'':Number(x.purchase_price),x.active!==false?'Yes':'No',x.supplier||'',balanceMap.get(x.id)||0]));
  ws.eachRow((row,n)=>{if(n>1){row.getCell(11).protection={locked:true};row.getCell(11).font={color:{argb:'FF888888'},italic:true};row.getCell(1).font={color:{argb:'FF777777'}}}});
 }
 // Add dropdown validation only after data rows; otherwise ExcelJS pre-creates
 // rows 2–500 and appends exported ingredients after the validation range.
 addValidations();
 try{
  const buffer=await wb.xlsx.writeBuffer();
  if(!buffer||!buffer.byteLength)throw new Error('The Excel workbook was generated empty.');
  const bytes=new Uint8Array(buffer);
  if(bytes[0]!==0x50||bytes[1]!==0x4b)throw new Error('The generated workbook is not a valid .xlsx file.');
  const blob=new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=template?'HibiCafe_Ingredient_Import_Template.xlsx':'HibiCafe_Ingredients_Export.xlsx';
  a.style.display='none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(()=>a.remove(),1000);
  // Keep the object URL alive long enough for the browser to start the download.
  window.setTimeout(()=>URL.revokeObjectURL(url),120000);
  toast(template?'Import template downloaded.':'Ingredient export downloaded.');
 }catch(error){
  console.error('Ingredient workbook generation failed:',error);
  toast('Could not generate Excel file: '+(error?.message||'Unknown error'));
 }
 }catch(error){console.error('Ingredient workbook setup failed:',error);toast('Excel generation failed: '+(error?.message||String(error)));}

}
function openIngredientImport(){
 if(!isSuperuser()){toast('Only superusers can import ingredients.');return}
 openInventoryView('<div class="modal-head"><h3>Import ingredients from Excel</h3><div class="msub">Upload the Hibi Cafe ingredient template or an exported workbook. Review the validation results before saving.</div></div><div class="modal-body"><div class="inv-stat" style="max-width:760px;margin-bottom:16px"><label style="display:block;font-size:12px;color:#666;margin-bottom:8px">Excel workbook (.xlsx)</label><input id="inv-import-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="width:100%;padding:12px;border:1px dashed #cbd2c4;border-radius:9px;background:#fbfcf9"><div class="inv-sub">Use the “Ingredients” worksheet. Current Stock is read-only and will not be changed by import.</div></div><div id="inv-import-preview"></div></div><div class="modal-foot"><button class="btn btn-secondary" id="inv-import-cancel">Cancel</button><button class="btn btn-primary" id="inv-import-save" disabled>Import valid rows</button></div>','overview');
 let staged=[];
 $('inv-import-cancel').onclick=closeInventoryView;
 $('inv-import-file').onchange=async e=>{
  const file=e.target.files?.[0];staged=[];$('inv-import-save').disabled=true;$('inv-import-preview').innerHTML='';
  if(!file)return;
  try{
   if(!window.ExcelJS)throw new Error('Excel support is unavailable. Refresh and try again.');
   const wb=new ExcelJS.Workbook();await wb.xlsx.load(await file.arrayBuffer());
   const ws=wb.getWorksheet('Ingredients');if(!ws)throw new Error('The workbook must contain a worksheet named “Ingredients”.');
   const headers=ws.getRow(1).values.slice(1).map(v=>String(v??'').trim().toLowerCase());
   const col=name=>headers.indexOf(name.toLowerCase())+1;
   const required=['ingredient name','category','consumption unit','purchase unit','conversion to consumption unit','minimum stock (purchase unit)','latest purchase price (php per purchase unit)'];
   const missing=required.filter(h=>!col(h));if(missing.length)throw new Error('Missing required columns: '+missing.join(', '));
   const categoryMap=new Map(cats.map(c=>[c.name.trim().toLowerCase(),c.id]));
   const byId=new Map(rows.map(x=>[String(x.id),x]));const byName=new Map(rows.map(x=>[x.name.trim().toLowerCase(),x]));
   const seen=new Set();const errors=[];
   for(let n=2;n<=ws.rowCount;n++){
    const row=ws.getRow(n);const val=name=>row.getCell(col(name)).value;
    const name=String(val('Ingredient Name')??'').trim();if(!name)continue;
    const category=String(val('Category')??'').trim(),consumption=String(val('Consumption Unit')??'').trim(),purchase=String(val('Purchase Unit')??'').trim();
    const conversion=Number(val('Conversion to Consumption Unit')),minimum=Number(val('Minimum Stock (Purchase Unit)'));
    const rawPrice=val('Latest Purchase Price (PHP per Purchase Unit)'),price=rawPrice==null||String(rawPrice).trim()===''?null:Number(rawPrice);
    const id=String(val('Ingredient ID')??'').trim();
    const supplier=col('Supplier')?String(val('Supplier')??'').trim():'';
    const rawActive=String(val('Active')??'').trim().toLowerCase();
    const active=rawActive===''?true:(['yes','true','1'].includes(rawActive)?true:(['no','false','0'].includes(rawActive)?false:null));
    const existing=(id&&byId.get(id))||byName.get(name.toLowerCase())||null;
    const problems=[];
    if(seen.has(name.toLowerCase()))problems.push('Duplicate name in workbook');seen.add(name.toLowerCase());
    if(!categoryMap.has(category.toLowerCase()))problems.push('Category does not exist');
    if(!consumptionOptions.some(x=>x[0]===consumption))problems.push('Invalid consumption unit');
    if(!purchaseOptions.some(x=>x[0]===purchase))problems.push('Invalid purchase unit');
    if(unitFamily(consumption)!==unitFamily(purchase))problems.push('Purchase and consumption units must be the same type');
    if(!Number.isFinite(conversion)||conversion<=0)problems.push('Conversion must be greater than zero');
    if(!Number.isFinite(minimum)||minimum<0)problems.push('Minimum stock must be zero or greater');
    if(price!==null&&(!Number.isFinite(price)||price<0))problems.push('Purchase price must be blank or zero or greater');
    if(active===null)problems.push('Active must be Yes or No');
    if(id&&!existing)problems.push('Ingredient ID not found; clear the ID to create a new ingredient');
    if(existing&&(existing.consumption_unit||existing.base_unit)!==consumption)problems.push('Consumption unit cannot be changed through import for an existing ingredient');
    if(existing&&purchaseFactor(existing)!==conversion&&Number(existing.quantity_on_hand||0)>0)problems.push('Conversion cannot be changed while stock is on hand');
    staged.push({row:n,name,supplier,category_id:categoryMap.get(category.toLowerCase()),consumption_unit:consumption,purchase_unit:purchase,conversion,minimum_stock:minimum,purchase_price:price,active,existing,problems});
   }
   if(!staged.length)throw new Error('No ingredient rows found. Add data below the header row.');
   const valid=staged.filter(x=>!x.problems.length).length,invalid=staged.length-valid;
   const table='<div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0"><span class="inv-pill">'+valid+' valid rows</span><span class="inv-pill '+(invalid?'low':'')+'">'+invalid+' rows with errors</span></div><div style="overflow:auto;max-height:420px"><table class="inv-table" style="min-width:760px"><thead><tr><th>Excel row</th><th>Ingredient</th><th>Action</th><th>Validation</th></tr></thead><tbody>'+staged.map(x=>'<tr><td>'+x.row+'</td><td>'+esc(x.name)+'</td><td>'+(x.existing?'Update':'Create')+'</td><td>'+(x.problems.length?'<span class="inv-pill low">'+esc(x.problems.join('; '))+'</span>':'<span class="inv-pill">Ready</span>')+'</td></tr>').join('')+'</tbody></table></div><div class="inv-sub" style="margin-top:12px">Rows with errors will be skipped. Existing ingredients are matched by Ingredient ID first, then by exact ingredient name. Stock balances are never overwritten.</div>';
   $('inv-import-preview').innerHTML=table;$('inv-import-save').disabled=valid===0;
   $('inv-import-save').textContent='Import '+valid+' valid row'+(valid===1?'':'s');
  }catch(err){$('inv-import-preview').innerHTML='<div class="inv-empty">'+esc(err.message)+'</div>'}
 };
 $('inv-import-save').onclick=async()=>{
  const valid=staged.filter(x=>!x.problems.length);if(!valid.length)return;
  if(!window.confirm('Import '+valid.length+' valid ingredient row(s)? Existing matching ingredients will be updated.'))return;
  $('inv-import-save').disabled=true;let created=0,updated=0,failed=0;
  for(const x of valid){
   const payload={name:x.name,supplier:x.supplier||null,category_id:x.category_id,base_unit:x.consumption_unit,consumption_unit:x.consumption_unit,purchase_unit:x.purchase_unit,purchase_conversion_to_base:x.conversion,stock_unit:x.purchase_unit,conversion_to_base:x.conversion,minimum_stock:x.minimum_stock,purchase_price:x.purchase_price,active:x.active,updated_at:new Date().toISOString(),updated_by:CURRENT_USER.id};
   const result=x.existing?await supabaseClient.from('inventory_items').update(payload).eq('id',x.existing.id):await supabaseClient.from('inventory_items').insert({...payload,created_by:CURRENT_USER.id});
   if(result.error){failed++;continue}
   if(x.existing)updated++;else created++;
   await writeAudit(x.existing?'inventory_item_updated':'inventory_item_created','inventory_item',x.existing?.id||'','',{name:x.name,source:'excel_import',consumption_unit:x.consumption_unit,purchase_unit:x.purchase_unit});
  }
  await load();toast('Import finished: '+created+' created, '+updated+' updated, '+failed+' failed.');if(failed)toast('Some rows failed to save. Check the ingredient list and retry those rows.');
 };
}

function sortHeader(column,label){return '<button type="button" class="inv-sort-head" data-sort-column="'+column+'">'+label+' <span aria-hidden="true">'+(sortColumn===column?(sortDirection==='asc'?'▲':'▼'):'↕')+'</span></button>'}
function render(){
 css();inventoryPolishCss();const host=root();if(!host)return;
 const normalizedQuery=query.trim().toLocaleLowerCase();
 const filtered=rows.filter(x=>(filter==='all'||x.category_id===filter)&&(x.name+' '+(x.supplier||'')).toLocaleLowerCase().includes(normalizedQuery)&&(stockFilter==='all'||(stockFilter==='low'?stockStatus(x)==='low':stockFilter==='out'?stockStatus(x)==='out':stockFilter==='in'?stockStatus(x)==='in':true)));
 const shown=[...filtered].sort((a,b)=>{
  const compare=(left,right)=>{
   if(typeof left==='number'&&typeof right==='number')return left-right;
   return String(left??'').localeCompare(String(right??''),undefined,{numeric:true,sensitivity:'base'});
  };
  const categoryName=x=>cats.find(c=>c.id===x.category_id)?.name||'';
  const isLow=x=>stockStatus(x)==='low';
  const value=x=>({
   name:x.name||'',category:categoryName(x),supplier:x.supplier||'',
   quantity:Number(x.quantity_on_hand)||0,minimum:Number(x.minimum_stock)||0,
   price:x.purchase_price==null?-1:Number(x.purchase_price),stockValue:x.purchase_price!=null&&x.purchase_price!==''&&Number.isFinite(Number(x.purchase_price))&&Number(x.purchase_price)>=0&&purchaseFactor(x)>0?(Number(x.quantity_on_hand)||0)*Number(x.purchase_price)/purchaseFactor(x):null,status:isLow(x)?0:1
  })[sortColumn];
  const leftValue=value(a),rightValue=value(b);
  if(sortColumn==='stockValue'&&(leftValue===null||rightValue===null))return leftValue===null?(rightValue===null?compare(a.name,b.name):1):-1;
  const result=compare(leftValue,rightValue);
  return (sortDirection==='desc'?-result:result)||compare(a.name,b.name);
 })
 const isLow=x=>stockStatus(x)==='low';
 const low=rows.filter(isLow).length;
 const out=rows.filter(x=>stockStatus(x)==='out').length;
 const above=rows.filter(x=>stockStatus(x)==='in').length;
 host.innerHTML='<div class="inv-wrap inv-overview">'+
  '<div class="inv-overview-head"><div class="inv-title"><h1>Inventory</h1><p>Monitor ingredient levels, record deliveries and manage stock activity.</p></div><div class="inv-actions"><button class="inv-btn secondary" id="inv-template">Download template</button><button class="inv-btn secondary" id="inv-export">Export Excel</button><button class="inv-btn secondary" id="inv-import">Import Excel</button><button class="inv-btn" id="inv-add">+ Add ingredient</button></div></div>'+inventoryTabBar('overview')+
  '<div class="inv-stats"><div class="inv-stat"><strong>'+rows.length+'</strong><span>ACTIVE INGREDIENTS</span></div><div class="inv-stat"><strong>'+above+'</strong><span>IN STOCK</span></div><div class="inv-stat"><strong>'+low+'</strong><span>LOW STOCK</span></div><div class="inv-stat"><strong>'+out+'</strong><span>OUT OF STOCK</span></div>'+(isSuperuser()?(()=>{const priced=rows.filter(x=>x.purchase_price!==null&&x.purchase_price!==undefined&&x.purchase_price!==''&&Number.isFinite(Number(x.purchase_price))&&Number(x.purchase_price)>=0&&purchaseFactor(x)>0);const total=priced.reduce((sum,x)=>sum+(Number(x.quantity_on_hand)||0)*Number(x.purchase_price)/purchaseFactor(x),0);const unpriced=rows.length-priced.length;return '<div class="inv-stat"><strong>₱'+total.toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2})+'</strong><span>ESTIMATED VALUE OF REMAINING STOCK'+(unpriced?' · '+unpriced+' unpriced ingredient'+(unpriced===1?'':'s')+' excluded':'')+'</span></div>'})():'')+'</div>'+
  '<div class="inv-toolbar"><div class="inv-tools"><div class="inv-search-wrap"><input id="inv-search" aria-label="Search ingredients" placeholder="Search ingredients…" value="'+esc(query)+'"></div><select id="inv-filter" aria-label="Filter by category"><option value="all">All categories</option>'+cats.map(c=>'<option value="'+c.id+'" '+(filter===c.id?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select><select id="inv-stock-filter" aria-label="Filter by stock status"><option value="all">All stock statuses</option><option value="low" '+(stockFilter==='low'?'selected':'')+'>Low stock</option><option value="out" '+(stockFilter==='out'?'selected':'')+'>Out of stock</option><option value="in" '+(stockFilter==='in'?'selected':'')+'>In stock</option></select><button class="inv-btn secondary inv-refresh" id="inv-refresh">Refresh</button></div></div>'+
  '<section class="inv-table-panel"><div class="inv-table-heading"><strong>Ingredient list</strong><span>Showing '+shown.length+' of '+rows.length+' ingredients</span></div>'+
  (shown.length?'<div class="inv-table-scroll"><table class="inv-table"><thead><tr><th>'+sortHeader('name','Ingredient')+'</th><th>'+sortHeader('category','Category')+'</th><th>'+sortHeader('supplier','Supplier')+'</th><th>'+sortHeader('quantity','On hand')+'</th><th>'+sortHeader('minimum','Minimum stock')+'</th>'+(isSuperuser()?'<th>'+sortHeader('price','Purchase price')+'</th><th>'+sortHeader('stockValue','Remaining Stock Value')+'</th>':'')+'<th>'+sortHeader('status','Stock status')+'</th><th>Actions</th></tr></thead><tbody>'+
  shown.map(x=>'<tr><td class="inv-ingredient-name">'+esc(x.name)+'</td><td>'+esc(cats.find(c=>c.id===x.category_id)?.name||'—')+'</td><td>'+esc(x.supplier||'—')+'</td><td>'+formatBalance(x)+'</td><td>'+fmt(x.minimum_stock)+' '+unitLabelForQty(purchaseUnit(x),x.minimum_stock)+'</td>'+(isSuperuser()?'<td class="inv-price">'+(x.purchase_price!=null?'₱'+Number(x.purchase_price).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2})+' / '+unitLabel(purchaseUnit(x)):'<span class="inv-muted">Not set</span>')+'</td><td class="inv-stock-value">'+(x.purchase_price!=null&&x.purchase_price!==''&&Number.isFinite(Number(x.purchase_price))&&Number(x.purchase_price)>=0&&purchaseFactor(x)>0?'₱'+((Number(x.quantity_on_hand)||0)*Number(x.purchase_price)/purchaseFactor(x)).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2}):'<span class="inv-muted">Not set</span>')+'</td>':'')+'<td><span class="inv-pill '+(stockStatus(x)==='low'?'low':stockStatus(x)==='out'?'out':'')+'">'+(stockStatus(x)==='low'?'Low stock':stockStatus(x)==='out'?'Out of stock':'In stock')+'</span></td><td><div class="inv-row-actions"><button class="inv-btn secondary" data-move="'+x.id+'">Stock actions</button> '+(isSuperuser()?'<button class="inv-btn secondary" data-edit="'+x.id+'">Edit</button>':'')+'</div></td></tr>').join('')+
  '</tbody></table></div>':(normalizedQuery||filter!=='all'?'<div class="inv-empty">No ingredients match your search or selected category.</div>':'<div class="inv-empty">No ingredients found. Add your first ingredient to begin tracking stock.</div>'))+
  '</section></div>';
 bindInventoryTabs();
 const search=$('inv-search');
 search.oninput=e=>{const value=e.target.value,start=e.target.selectionStart??value.length,end=e.target.selectionEnd??value.length;query=value;render();const next=$('inv-search');next.focus();next.setSelectionRange(start,end)};
 $('inv-filter').onchange=e=>{filter=e.target.value;render()};
 $('inv-stock-filter').onchange=e=>{stockFilter=e.target.value;render()};
 host.querySelectorAll('[data-sort-column]').forEach(b=>b.onclick=()=>{const next=b.dataset.sortColumn;if(sortColumn===next)sortDirection=sortDirection==='asc'?'desc':'asc';else{sortColumn=next;sortDirection='asc'}render()});
 $('inv-refresh').onclick=()=>load().catch(err=>toast(err.message));
 $('inv-add')?.addEventListener('click',()=>itemModal());
 $('inv-template')?.addEventListener('click',()=>ingredientWorkbook(true));$('inv-export')?.addEventListener('click',()=>ingredientWorkbook(false));$('inv-import')?.addEventListener('click',openIngredientImport);

 
 
 host.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>movementModal(rows.find(x=>x.id===b.dataset.move)));
 host.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>itemModal(rows.find(x=>x.id===b.dataset.edit)));
}
async function itemModal(item=null){
 if(!isSuperuser()){toast('Only superusers can manage ingredients.');return}
 let canChangeConsumption=!item;
 if(item){
  const [history,counts,recipes]=await Promise.all([
   supabaseClient.from('inventory_movements').select('id',{count:'exact',head:true}).eq('item_id',item.id),
   supabaseClient.from('inventory_stock_counts').select('id',{count:'exact',head:true}).eq('item_id',item.id),
   supabaseClient.from('inventory_recipe_lines').select('id',{count:'exact',head:true}).eq('item_id',item.id)
  ]);
  canChangeConsumption=Number(item.quantity_on_hand||0)===0&&
   !history.error&&Number(history.count||0)===0&&
   !counts.error&&Number(counts.count||0)===0&&
   !recipes.error&&Number(recipes.count||0)===0;
 }
 const cUnit=consumptionUnit(item||{}),pUnit=purchaseUnit(item||{}),factor=purchaseFactor(item||{});
 const cOptions=consumptionOptions.map(u=>'<option value="'+u[0]+'" '+(cUnit===u[0]?'selected':'')+'>'+u[1]+'</option>').join('');
 openInventoryView('<div class="modal-head"><h3>'+(item?'Edit ingredient':'Add ingredient')+'</h3><div class="msub">Stock is stored in the consumption unit. Purchase-unit and pack-size changes affect how the existing balance is displayed and how future deliveries are converted; they do not rewrite the stock ledger.</div></div><div class="modal-body"><div class="inv-modal-grid"><div class="wide"><label>Ingredient name</label><input id="inv-name" maxlength="100" value="'+esc(item?.name||'')+'" placeholder="e.g. Vanilla syrup"></div><div><label>Supplier (optional)</label><input id="inv-supplier" maxlength="120" value="'+esc(item?.supplier||'')+'" placeholder="e.g. ABC Trading"></div><div><label>Category</label><select id="inv-cat">'+cats.map(c=>'<option value="'+c.id+'" '+(item?.category_id===c.id?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></div><div><label>Consumption unit (used by recipes)</label><select id="inv-consumption" '+(canChangeConsumption?'':'disabled')+'>'+cOptions+'</select>'+(item?(canChangeConsumption?'<div class="inv-sub">No stock, movement, stock-count, or recipe history exists, so this unit can still be changed.</div>':'<div class="inv-sub">Locked because stock, movement, stock-count, or recipe history exists. This protects recipe quantities and the historical stock ledger.</div>'):'')+'</div><div><label>Purchase unit (how you buy it)</label><select id="inv-purchase"></select></div><div class="wide"><label id="inv-conversion-label">Contents in consumption units per purchase unit</label><input id="inv-conversion" type="number" min="0.001" step="0.001" value="'+factor+'" placeholder="e.g. 750"><div class="inv-sub" id="inv-conversion-help">Example: 1 bottle contains 750 ml.</div></div><div><label>Minimum stock (<span id="inv-min-unit">'+unitLabel(pUnit)+'</span>)</label><input id="inv-min" type="number" min="0" step="0.001" value="'+(item?Number(item.minimum_stock||0):0)+'"><div class="inv-sub">The physical minimum-stock threshold is preserved when the pack conversion changes.</div></div><div class="wide"><label style="display:flex;align-items:center;gap:10px"><input id="inv-stock-notifications" type="checkbox" style="width:auto" '+(item?.stock_notifications_enabled===false?'':'checked')+'> Include this ingredient in low-stock and out-of-stock notifications</label><div class="inv-sub">This setting affects alerts only. It does not change stock tracking or menu availability.</div></div><div><label>Latest purchase price (₱ per <span id="inv-price-unit">'+unitLabel(pUnit)+'</span>)</label><input id="inv-price" type="number" min="0" step="0.01" value="'+(item?.purchase_price??'')+'" placeholder="e.g. 350"><div class="inv-sub" id="inv-price-help">Enter the latest price for the selected purchase unit.</div></div></div></div><div class="modal-foot"><button class="btn btn-secondary" id="inv-cancel">Cancel</button><button class="btn btn-primary" id="inv-save">Save ingredient</button></div>', 'overview');
 $('inv-cancel').onclick=closeInventoryView;
 const cSel=$('inv-consumption'),pSel=$('inv-purchase'),conv=$('inv-conversion'),convLabel=$('inv-conversion-label'),convHelp=$('inv-conversion-help'),minInput=$('inv-min'),priceInput=$('inv-price');
 let minimumBaseThreshold=(item?Number(item.minimum_stock||0):0)*factor;
 let activeConversion=factor;
 let priceTouched=false;
 let priceConfigKey=pUnit+'|'+factor;
 priceInput.addEventListener('input',()=>{priceTouched=true});
 const syncMinimum=(nextFactor)=>{
  if(!Number.isFinite(nextFactor)||nextFactor<=0)return;
  minInput.value=String(Number((minimumBaseThreshold/nextFactor).toFixed(3)));
  activeConversion=nextFactor;
  $('inv-min-unit').textContent=unitLabel(pSel.value);
  $('inv-price-unit').textContent=unitLabel(pSel.value);
 };
 minInput.addEventListener('input',()=>{
  const entered=Number(minInput.value);
  if(Number.isFinite(entered)&&entered>=0)minimumBaseThreshold=entered*activeConversion;
 });
 const updatePriceForConfiguration=()=>{
  const currentFactor=Number(conv.value);
  const nextKey=pSel.value+'|'+(Number.isFinite(currentFactor)&&currentFactor>0?currentFactor:'pending');
  if(nextKey!==priceConfigKey){
   priceConfigKey=nextKey;
   priceTouched=false;
   priceInput.value='';
   $('inv-price-help').textContent='Pack/unit changed. Enter a fresh price for the selected purchase unit to avoid using a price from the previous pack size.';
   return;
  }
  if(!item||priceTouched)return;
  const changed=pSel.value!==pUnit||Math.abs(currentFactor-factor)>0.0000001;
  priceInput.value=changed?'':(item.purchase_price??'');
  $('inv-price-help').textContent=changed?'Pack/unit changed. Enter a fresh price for the selected purchase unit to avoid using a price from the previous pack size.':'Enter the latest price for the selected purchase unit.';
 };
 const updatePurchase=()=>{
  const family=unitFamily(cSel.value),prior=pSel.value||pUnit,choices=purchaseOptions.filter(u=>u[2]===family);
  pSel.innerHTML=choices.map(u=>'<option value="'+u[0]+'">'+u[1]+'</option>').join('');
  if(choices.some(u=>u[0]===prior))pSel.value=prior;
  const auto=standardFactor(pSel.value,cSel.value);
  convLabel.textContent='1 '+unitLabel(pSel.value)+' contains how many '+unitLabel(cSel.value)+'?';
  if(auto!==null){
   conv.value=auto;conv.disabled=true;convHelp.textContent='Automatic unit conversion.';
   syncMinimum(auto);
  }else{
   conv.disabled=false;
   if(!item||pSel.value!==pUnit)conv.value='';
   else conv.value=factor;
   convHelp.textContent='Enter the contents of one '+unitLabel(pSel.value)+' in '+unitLabel(cSel.value)+'. Example: 1 bottle = 750 ml. Existing stock remains unchanged; this conversion applies to balance display and future deliveries.';
   if(Number(conv.value)>0)syncMinimum(Number(conv.value));
  }
  updatePriceForConfiguration();
 };
 cSel.onchange=updatePurchase;
 pSel.onchange=updatePurchase;
 conv.addEventListener('input',()=>{
  const next=Number(conv.value);
  if(Number.isFinite(next)&&next>0)syncMinimum(next);
  updatePriceForConfiguration();
 });
 updatePurchase();
 $('inv-save').onclick=async()=>{
  const name=$('inv-name').value.trim(),category_id=$('inv-cat').value,consumption_unit=cSel.value,purchase_unit=pSel.value,conversion=Number(conv.value),minimum_stock=Number(minInput.value);
  if(!name||!category_id||!Number.isFinite(minimum_stock)||minimum_stock<0||!Number.isFinite(conversion)||conversion<=0){toast('Complete the ingredient details and enter a valid pack conversion.');return}
  if(unitFamily(purchase_unit)!==unitFamily(consumption_unit)){toast('Purchase and consumption units must measure the same type of quantity.');return}
  if(item&&!canChangeConsumption&&consumption_unit!==cUnit){toast('The consumption unit cannot be changed because this ingredient has stock, movement, stock-count, or recipe history.');return}
  const purchase_price=priceInput.value.trim()===''?null:Number(priceInput.value);
  if(purchase_price!==null&&(!Number.isFinite(purchase_price)||purchase_price<0)){toast('Enter a valid purchase price.');return}
  const supplier=$('inv-supplier').value.trim();
  const payload={name,supplier:supplier||null,category_id,base_unit:consumption_unit,consumption_unit,purchase_unit,purchase_conversion_to_base:conversion,stock_unit:purchase_unit,conversion_to_base:conversion,minimum_stock,purchase_price,stock_notifications_enabled:$('inv-stock-notifications').checked,updated_at:new Date().toISOString(),updated_by:CURRENT_USER.id};
  const res=item?await supabaseClient.from('inventory_items').update(payload).eq('id',item.id):await supabaseClient.from('inventory_items').insert({...payload,created_by:CURRENT_USER.id});
  if(res.error){toast(res.error.message);return}
  await writeAudit(item?'inventory_item_updated':'inventory_item_created','inventory_item',item?.id||'','',{
   name,previous_consumption_unit:item?cUnit:null,consumption_unit,
   previous_purchase_unit:item?pUnit:null,purchase_unit,
   previous_purchase_conversion_to_base:item?factor:null,purchase_conversion_to_base:conversion,
   previous_minimum_stock:item?Number(item.minimum_stock||0):null,minimum_stock,
   previous_purchase_price:item?.purchase_price??null,purchase_price
  });
  await load();
  toast('Ingredient saved. Existing stock quantities and historical ledger entries were preserved.');
 }
}
async function categoryModal(){
 if(!isSuperuser())return;
 const categoryCounts=await Promise.all(cats.map(async c=>{
  const r=await supabaseClient.from('inventory_items').select('id',{count:'exact',head:true}).eq('category_id',c.id);
  return {id:c.id,count:r.error?null:Number(r.count||0),error:r.error};
 }));
 const countById=new Map(categoryCounts.map(x=>[x.id,x]));
 openInventoryView('<div class="modal-head"><h3>Inventory categories</h3><div class="msub">Add and rename categories anytime. A category can be deleted only when no ingredients—active or inactive—are assigned to it.</div></div><div class="modal-body"><div class="inv-stat" style="max-width:560px;margin-bottom:18px"><label style="display:block;font-size:12px;color:#666;margin-bottom:7px">New category name</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="inv-category-name" maxlength="80" placeholder="e.g. Dairy & milk" style="flex:1;min-width:220px;border:1px solid #ddd;border-radius:9px;padding:11px"><button class="inv-btn" id="inv-category-add">Add category</button></div></div><h4 style="margin:22px 0 10px">Current categories</h4><div style="overflow:auto"><table class="inv-table"><thead><tr><th>Category</th><th>Ingredients</th><th>Actions</th></tr></thead><tbody>'+cats.map(c=>{const info=countById.get(c.id),count=info?.count;return '<tr><td><strong>'+esc(c.name)+'</strong></td><td>'+(count===null||count===undefined?'Count unavailable':count)+'</td><td><button class="inv-btn secondary" data-category-rename="'+c.id+'">Rename</button> <button class="inv-btn secondary" data-category-delete="'+c.id+'" '+(count!==0?'disabled title="Delete is allowed only when no ingredients are assigned"':'')+'>Delete</button>'+(count===null?'<div class="inv-sub">Could not verify ingredient count; deletion is disabled.</div>':count>0?'<div class="inv-sub">Move or remove all '+count+' assigned ingredient'+(count===1?'':'s')+' before deleting.</div>':'')+'</td></tr>'}).join('')+'</tbody></table></div></div>', 'categories');
 $('inv-category-add').onclick=async()=>{const name=$('inv-category-name').value.trim();if(!name){toast('Enter a category name.');return}if(cats.some(c=>c.name.toLowerCase()===name.toLowerCase())){toast('That category already exists.');return}const r=await supabaseClient.from('inventory_categories').insert({name});if(r.error){toast(r.error.message);return}await writeAudit('inventory_category_created','inventory_category','', '',{name});await load();await categoryModal();toast('Category added.')};
 root().querySelectorAll('[data-category-rename]').forEach(btn=>btn.onclick=async()=>{const category=cats.find(c=>c.id===btn.dataset.categoryRename);if(!category)return;const name=window.prompt('Rename category:',category.name);if(name===null)return;const next=name.trim();if(!next){toast('Category name cannot be empty.');return}if(next.toLowerCase()!==category.name.toLowerCase()&&cats.some(c=>c.id!==category.id&&c.name.toLowerCase()===next.toLowerCase())){toast('That category already exists.');return}if(next===category.name)return;const r=await supabaseClient.from('inventory_categories').update({name:next}).eq('id',category.id);if(r.error){toast(r.error.message);return}await writeAudit('inventory_category_renamed','inventory_category',category.id,'',{oldName:category.name,newName:next});await load();await categoryModal();toast('Category renamed.')});
 root().querySelectorAll('[data-category-delete]').forEach(btn=>btn.onclick=async()=>{const category=cats.find(c=>c.id===btn.dataset.categoryDelete);if(!category)return;const check=await supabaseClient.from('inventory_items').select('id',{count:'exact',head:true}).eq('category_id',category.id);if(check.error){toast('Could not verify assigned ingredients. Category was not deleted.');return}const count=Number(check.count||0);if(count>0){toast('Cannot delete: '+count+' ingredient'+(count===1?' is':'s are')+' still assigned to this category.');await categoryModal();return}if(!window.confirm('Delete the empty category "'+category.name+'"? This cannot be undone.'))return;const r=await supabaseClient.from('inventory_categories').delete().eq('id',category.id);if(r.error){toast(r.error.message);return}await writeAudit('inventory_category_deleted','inventory_category',category.id,'',{name:category.name});if(filter===category.id)filter='all';await load();await categoryModal();toast('Category deleted.')});
}
async function warehouseModal(){
 const [br,mr]=await Promise.all([supabaseClient.from('warehouse_inventory_balances').select('item_id,quantity_on_hand'),supabaseClient.from('warehouse_inventory_movements').select('id,item_id,movement_type,quantity_delta,entered_quantity,entered_unit,reason,reference,created_at,created_by_name').order('created_at',{ascending:false}).limit(200)]);
 if(br.error){toast(br.error.message);return}if(mr.error){toast(mr.error.message);return}
 const balances=new Map((br.data||[]).map(x=>[x.item_id,Number(x.quantity_on_hand)||0]));
 const name=id=>rows.find(x=>x.id===id)?.name||'Archived ingredient';
 const qty=(item,n)=>fmt(Number(n||0)/purchaseFactor(item))+' '+unitLabel(purchaseUnit(item));
 const items=rows.filter(x=>x.active!==false);
 const history=(mr.data||[]).map(x=>{const it=rows.find(i=>i.id===x.item_id)||{};const sign=x.quantity_delta<0?'-':'+';const q=x.entered_quantity!=null&&x.entered_unit?sign+fmt(x.entered_quantity)+' '+unitLabel(x.entered_unit):sign+qty(it,Math.abs(x.quantity_delta));return '<tr><td>'+new Date(x.created_at).toLocaleString('en-PH',{timeZone:'Asia/Manila'})+'</td><td>'+esc(name(x.item_id))+'</td><td>'+esc(x.movement_type.replace(/_/g,' '))+'</td><td>'+esc(q)+'</td><td>'+esc(x.reason||'—')+(x.reference?' · '+esc(x.reference):'')+'</td><td>'+esc(x.created_by_name||'—')+'</td></tr>'}).join('');
 const canManage=isSuperuser();
 openInventoryView('<div class="modal-head"><h3>Warehouse inventory</h3><div class="msub">Separate stock location. Warehouse stock never counts toward cafe availability until transferred into store inventory.</div></div><div class="inv-stats"><div class="inv-stat"><strong>'+items.length+'</strong><span>ACTIVE INGREDIENTS</span></div><div class="inv-stat"><strong>'+(br.data||[]).filter(x=>Number(x.quantity_on_hand)>0).length+'</strong><span>ITEMS WITH WAREHOUSE STOCK</span></div></div><div class="inv-workspace-tools"><input id="wh-search" placeholder="Search ingredients"><button class="inv-btn secondary" id="wh-refresh">Refresh</button></div><div class="modal-body"><div style="overflow:auto"><table class="inv-table"><thead><tr><th>Ingredient</th><th>Category</th><th>Warehouse on hand</th><th>Store on hand</th>'+(canManage?'<th>Action</th>':'')+'</tr></thead><tbody id="wh-items"></tbody></table></div></div><div class="modal-head" style="margin-top:28px"><h3>Recent warehouse movements</h3><div class="msub">Latest 200 warehouse-only movements · newest first</div></div><div class="modal-body"><div style="overflow:auto"><table class="inv-table"><thead><tr><th>Date</th><th>Ingredient</th><th>Movement</th><th>Quantity</th><th>Reason / Reference</th><th>Recorded by</th></tr></thead><tbody>'+(history||'<tr><td colspan="6" class="inv-empty">No warehouse movements recorded yet.</td></tr>')+'</tbody></table></div></div>','warehouse');
 const render=()=>{const q=$('wh-search').value.trim().toLowerCase();const shown=items.filter(x=>(x.name+' '+(x.supplier||'')).toLowerCase().includes(q));$('wh-items').innerHTML=shown.map(x=>'<tr><td><strong>'+esc(x.name)+'</strong></td><td>'+esc(cats.find(c=>c.id===x.category_id)?.name||'—')+'</td><td>'+esc(qty(x,balances.get(x.id)||0))+'</td><td>'+esc(formatBalance(x))+'</td>'+(canManage?'<td><button class="inv-btn secondary" data-wh-move="'+x.id+'">Warehouse stock actions</button></td>':'')+'</tr>').join('')||'<tr><td colspan="'+(canManage?5:4)+'" class="inv-empty">No ingredients match your search.</td></tr>';root().querySelectorAll('[data-wh-move]').forEach(b=>b.onclick=()=>warehouseMovementModal(rows.find(x=>x.id===b.dataset.whMove)))};
 $('wh-search').oninput=render;$('wh-refresh').onclick=()=>warehouseModal();render();
}
function warehouseMovementModal(item){
 if(!isSuperuser()){toast('Warehouse inventory is restricted to superusers.');return}if(!item)return;
 const factor=purchaseFactor(item),pUnit=purchaseUnit(item),cUnit=consumptionUnit(item);
 openInventoryView('<div class="modal-head"><h3>Record warehouse activity</h3><div class="msub">'+esc(item.name)+' · Warehouse stock is separate from cafe stock</div></div><div class="modal-body"><div class="inv-modal-grid"><div><label>Activity</label><select id="wh-type"><option value="stock_in">Receive into warehouse</option><option value="stock_out">Stock out from warehouse</option><option value="adjustment">Adjustment</option></select></div><div><label>Quantity ('+unitLabel(pUnit)+')</label><input id="wh-qty" type="number" min="0.001" step="0.001"></div><div id="wh-direction-wrap" style="display:none"><label>Adjustment direction</label><select id="wh-direction"><option value="add">Add stock</option><option value="subtract">Subtract stock</option></select></div><div class="wide"><label>Reason</label><input id="wh-reason" maxlength="250" placeholder="Required for adjustments"></div><div class="wide"><label>Reference (optional)</label><input id="wh-ref" maxlength="120"></div></div><div class="inv-sub" style="margin-top:12px">One '+unitLabel(pUnit)+' = '+fmt(factor)+' '+unitLabel(cUnit)+'. Stock-out cannot exceed warehouse quantity.</div></div><div class="modal-foot"><button class="btn btn-secondary" id="wh-cancel">Cancel</button><button class="btn btn-primary" id="wh-submit">Save</button></div>','warehouse');
 $('wh-cancel').onclick=()=>warehouseModal();$('wh-type').onchange=()=>$('wh-direction-wrap').style.display=$('wh-type').value==='adjustment'?'block':'none';
 $('wh-submit').onclick=async()=>{const type=$('wh-type').value,n=Number($('wh-qty').value),reason=$('wh-reason').value.trim(),reference=$('wh-ref').value.trim();if(!Number.isFinite(n)||n<=0){toast('Enter a valid quantity.');return}if(type==='adjustment'&&!reason){toast('A reason is required for adjustments.');return}const sign=type==='stock_out'||(type==='adjustment'&&$('wh-direction').value==='subtract')?-1:1,delta=Number((n*factor*sign).toFixed(3));const r=await supabaseClient.rpc('hibi_inventory_warehouse_move',{p_item_id:item.id,p_movement_type:type,p_quantity_delta:delta,p_reason:reason||null,p_reference:reference||null,p_entered_quantity:n,p_entered_unit:pUnit,p_created_by_name:currentActor()});if(r.error){toast(r.error.message);return}await writeAudit('warehouse_inventory_'+type,'inventory_item',item.id,reason||type,{quantity_delta:delta,entered_quantity:n,entered_unit:pUnit,reference});toast('Warehouse movement recorded.');await warehouseModal()};
}

function movementModal(item){
 if(!item)return;
 const cUnit=consumptionUnit(item),pUnit=purchaseUnit(item),factor=purchaseFactor(item),superuser=isSuperuser();
 const options=superuser
  ?'<option value="stock_in">Delivery</option><option value="from_warehouse">From Warehouse</option><option value="other_stock_in">Others</option><option value="stocktake">Physical stock count</option><option value="adjustment">Adjustment</option><option value="waste">Waste / spoilage</option>'
  :'<option value="stock_in">Delivery</option><option value="from_warehouse">From Warehouse</option><option value="other_stock_in">Others</option>';
 openInventoryView('<div class="modal-head"><h3>Record inventory activity</h3><div class="msub">'+esc(item.name)+' · Current store stock: '+formatBalance(item)+'</div></div><div class="modal-body"><div class="inv-modal-grid"><div><label>Activity</label><select id="inv-type">'+options+'</select></div><div><label id="inv-qty-label">Quantity ('+unitLabel(pUnit)+')</label><input id="inv-qty" type="number" min="0" step="0.001" placeholder="0"></div><div id="inv-direction-wrap" style="display:none"><label>Adjustment direction</label><select id="inv-direction"><option value="add">Add stock</option><option value="subtract">Subtract stock</option></select></div><div class="wide"><label>Reason / note <span style="color:#b33" id="inv-reason-required">*</span></label><input id="inv-reason" maxlength="250" placeholder="Required for Others, counts, adjustments and waste"></div><div class="wide"><label>Supplier / reference (optional)</label><input id="inv-ref" maxlength="120" placeholder="Supplier or delivery reference"></div></div><div class="inv-sub" style="margin-top:12px" id="inv-movement-help">Enter deliveries in '+unitLabel(pUnit)+'. One '+unitLabel(pUnit)+' = '+fmt(factor)+' '+unitLabel(cUnit)+'.</div></div><div class="modal-foot"><button class="btn btn-secondary" id="inv-cancel">Cancel</button><button class="btn btn-primary" id="inv-submit">Save</button></div>', 'overview');
 $('inv-cancel').onclick=closeInventoryView;
 const updateType=()=>{
  const type=$('inv-type').value,pack=type==='stock_in'||type==='stocktake'||type==='from_warehouse'||type==='other_stock_in';
  const reasonRequired=!['stock_in','from_warehouse'].includes(type);
  $('inv-direction-wrap').style.display=type==='adjustment'?'block':'none';
  $('inv-reason-required').style.display=reasonRequired?'inline':'none';
  $('inv-qty-label').textContent=(type==='stocktake'?'Actual physical quantity':type==='stock_in'?'Delivered quantity':type==='from_warehouse'?'Transfer quantity':type==='other_stock_in'?'Quantity added':'Quantity')+' ('+unitLabel(pack?pUnit:cUnit)+')';
  $('inv-qty').placeholder=type==='stocktake'?fmt(item.quantity_on_hand/factor):'0';
  $('inv-movement-help').textContent=type==='stock_in'?'Delivery received directly at the cafe. No reason or note is required. Record its cost separately under OPEX.':type==='from_warehouse'?'Transfer stock from warehouse to cafe. Warehouse decreases and store stock increases together. No reason or note is required.':type==='other_stock_in'?'Use Others for any stock addition that is not a delivery or warehouse transfer. A reason or note is required.':type==='stocktake'?'Enter actual quantity on hand in '+unitLabel(pUnit)+'. A reason is required.':type==='adjustment'?'Enter adjustment in '+unitLabel(cUnit)+'. A reason is required.':'Enter this quantity in '+unitLabel(cUnit)+'. A reason is required.';
 };
 $('inv-type').onchange=updateType;updateType();
 $('inv-submit').onclick=async()=>{
  const type=$('inv-type').value,n=Number($('inv-qty').value),reason=$('inv-reason').value.trim(),reference=$('inv-ref').value.trim();
  if(!Number.isFinite(n)||n<0||(type!=='stocktake'&&n<=0)){toast('Enter a valid quantity.');return}
  if(!['stock_in','from_warehouse'].includes(type)&&!reason){toast('A reason or note is required.');return}
  const pack=type==='stock_in'||type==='stocktake'||type==='from_warehouse'||type==='other_stock_in',entered_unit=pack?pUnit:cUnit,entered_quantity=n,baseQuantity=Number((pack?n*factor:n).toFixed(3));
  if(type==='stocktake'){
   if(!superuser){toast('Physical stock counts are restricted to superusers.');return}
   const result=await supabaseClient.rpc('hibi_record_inventory_stock_count',{p_item_id:item.id,p_actual_purchase_quantity:n,p_reason:reason,p_reference:reference||null});
   if(result.error){toast(result.error.message);return}
   const data=Array.isArray(result.data)?result.data[0]:result.data,variance=Number(data?.variance)||0;
   await writeAudit('inventory_stock_count','inventory_item',item.id,reason,{system_quantity:data?.system_quantity,actual_quantity:data?.actual_quantity,variance,purchase_unit:pUnit});
   await load();toast(variance===0?'Stock count recorded. No variance.':'Stock count recorded and balance adjusted.');return;
  }
  if(type==='from_warehouse'){
   const r=await supabaseClient.rpc('hibi_inventory_transfer_from_warehouse',{p_item_id:item.id,p_quantity_delta:baseQuantity,p_reason:null,p_reference:reference||null,p_entered_quantity:n,p_entered_unit:pUnit});
   if(r.error){toast(r.error.message);return}
   await writeAudit('inventory_from_warehouse','inventory_item',item.id,'Warehouse transfer',{entered_quantity:n,entered_unit:pUnit,quantity_delta:baseQuantity,reference});
   await load();toast('Warehouse stock transferred to store.');return;
  }
  if(type==='stock_in'||type==='other_stock_in'){
   const r=await supabaseClient.from('inventory_movements').insert({item_id:item.id,movement_type:type,quantity_delta:baseQuantity,entered_quantity:n,entered_unit:pUnit,reason:reason||null,reference:reference||null,created_by:CURRENT_USER.id,created_by_name:currentActor()});
   if(r.error){toast(r.error.message);return}
  }else{
   if(!superuser){toast('This inventory action is restricted to superusers.');return}
   const delta=type==='waste'||(type==='adjustment'&&$('inv-direction').value==='subtract')?-n:n;
   const r=await supabaseClient.from('inventory_movements').insert({item_id:item.id,movement_type:type,quantity_delta:delta,entered_quantity:n,entered_unit:cUnit,reason,reference:reference||null,created_by:CURRENT_USER.id,created_by_name:currentActor()});
   if(r.error){toast(r.error.message);return}
  }
  await writeAudit('inventory_'+type,'inventory_item',item.id,reason||'Delivery',{entered_quantity:n,entered_unit,quantity_delta:type==='stock_in'||type==='other_stock_in'?baseQuantity:(type==='waste'||$('inv-direction')?.value==='subtract'?-n:n),reference});
  await load();toast('Inventory activity recorded.');
 };
}
async function historyModal(){
 const [r,voidsResult]=await Promise.all([supabaseClient.from('inventory_movements').select('id,item_id,movement_type,quantity_delta,entered_quantity,entered_unit,reason,reference,supplier,created_at,created_by_name').order('created_at',{ascending:false}).limit(500),isSuperuser()?supabaseClient.from('inventory_movement_voids').select('original_movement_id'):Promise.resolve({data:[],error:null})]);
 if(r.error){toast(r.error.message);return}if(voidsResult.error){toast('Could not load stock-in void status: '+voidsResult.error.message);return}
 const voidedIds=new Set((voidsResult.data||[]).map(x=>x.original_movement_id));
 const name=id=>rows.find(x=>x.id===id)?.name||'Archived ingredient';
 const qty=x=>{const item=rows.find(i=>i.id===x.item_id),sign=x.quantity_delta<0?'-':'+';if(x.entered_quantity!==null&&x.entered_quantity!==undefined&&x.entered_unit){const entered=sign+fmt(x.entered_quantity)+' '+unitLabel(x.entered_unit);return entered+(x.entered_unit!==consumptionUnit(item||{})?' ('+fmt(Math.abs(x.quantity_delta))+' '+unitLabel(consumptionUnit(item||{}))+')':'')}return sign+fmt(Math.abs(x.quantity_delta))+' '+unitLabel(consumptionUnit(item||{}))};
 const data=r.data||[];
 openInventoryView('<div class="modal-head"><h3>Inventory movement history</h3><div class="msub">Latest 500 stock movements · newest first. Use filters to narrow the ledger.</div></div><div class="inv-workspace-tools"><input type="date" id="move-from" aria-label="From date"><input type="date" id="move-to" aria-label="To date"><select id="move-item"><option value="all">All ingredients</option>'+rows.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select><select id="move-type"><option value="all">All movement types</option>'+[...new Set(data.map(x=>x.movement_type))].sort().map(x=>'<option value="'+esc(x)+'">'+esc(x.replace(/_/g,' '))+'</option>').join('')+'</select><input id="move-search" placeholder="Search reason / reference / user" aria-label="Search movement details"><button class="inv-btn secondary" id="move-clear">Clear filters</button><span class="inv-result-count" id="move-count"></span></div><div class="modal-body"><div style="overflow:auto;max-height:none"><table class="inv-table"><thead><tr><th>Date</th><th>Ingredient</th><th>Type</th><th>Quantity</th><th>Reason / Reference</th><th>Recorded by</th></tr></thead><tbody id="move-results"></tbody></table></div></div>');
 const render=()=>{const from=$('move-from').value,to=$('move-to').value,item=$('move-item').value,type=$('move-type').value,q=$('move-search').value.trim().toLowerCase();const shown=data.filter(x=>{const day=new Date(x.created_at).toLocaleDateString('en-CA',{timeZone:'Asia/Manila'});return(!from||day>=from)&&(!to||day<=to)&&(item==='all'||x.item_id===item)&&(type==='all'||x.movement_type===type)&&(!q||[x.reason,x.reference,x.created_by_name,name(x.item_id)].some(v=>String(v||'').toLowerCase().includes(q)))});$('move-count').textContent='Showing '+shown.length+' of '+data.length;$('move-results').innerHTML=shown.map(x=>'<tr><td>'+new Date(x.created_at).toLocaleString('en-PH',{timeZone:'Asia/Manila'})+'</td><td>'+esc(name(x.item_id))+'</td><td>'+esc(x.movement_type.replace(/_/g,' '))+'</td><td>'+qty(x)+'</td><td>'+esc(x.reason||'—')+(x.reference?' · '+esc(x.reference):'')+'</td><td>'+esc(x.created_by_name||'—')+'</td><td>'+(isSuperuser()&&['stock_in','other_stock_in'].includes(x.movement_type)?(voidedIds.has(x.id)?'<span class="inv-pill low">Voided</span>':'<button type="button" class="inv-btn secondary" data-void-stock-in="'+x.id+'">Void</button>'):'—')+'</td></tr>').join('')||'<tr><td colspan="7" class="inv-empty">No movements match the selected filters.</td></tr>'};
 ['move-from','move-to','move-item','move-type','move-search'].forEach(id=>$(id).addEventListener(id==='move-search'?'input':'change',render));
 $('move-clear').onclick=()=>{['move-from','move-to'].forEach(id=>$(id).value='');$('move-item').value='all';$('move-type').value='all';$('move-search').value='';render()};
 $('move-results').addEventListener('click',async e=>{const b=e.target.closest('[data-void-stock-in]');if(!b)return;const movementId=b.dataset.voidStockIn;if(!window.confirm('Void this stock-in? The system will create reversal entries and will not delete the original movement.'))return;const reason=window.prompt('Enter the reason for voiding this stock-in (at least 2 characters):');if(reason===null)return;if(reason.trim().length<2){toast('A reason of at least 2 characters is required.');return}b.disabled=true;const result=await supabaseClient.rpc('hibi_inventory_void_stock_in',{p_movement_id:movementId,p_reason:reason.trim()});if(result.error){toast(result.error.message);b.disabled=false;return}await writeAudit('inventory_stock_in_voided','inventory_movement',movementId,reason.trim(),result.data||{});toast('Stock-in voided. Reversal entries were recorded.');historyModal()});
 render();
}

async function stockCountHistoryModal(){
 const r=await supabaseClient.from('inventory_stock_counts').select('id,item_id,system_quantity,actual_quantity,variance,purchase_unit,actual_purchase_quantity,purchase_conversion_to_base,reason,counted_by_name,counted_at').order('counted_at',{ascending:false}).limit(500);
 if(r.error){toast(r.error.message);return}
 const data=r.data||[],name=id=>rows.find(x=>x.id===id)?.name||'Archived ingredient';
 openInventoryView('<div class="modal-head"><h3>Physical stock count history</h3><div class="msub">Latest 500 physical counts · includes counts with no variance.</div></div><div class="inv-workspace-tools"><input type="date" id="count-from" aria-label="From date"><input type="date" id="count-to" aria-label="To date"><select id="count-item"><option value="all">All ingredients</option>'+rows.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select><select id="count-variance"><option value="all">All count results</option><option value="variance">With variance</option><option value="matched">No variance</option></select><input id="count-search" placeholder="Search reason / counted by" aria-label="Search count details"><button class="inv-btn secondary" id="count-clear">Clear filters</button><span class="inv-result-count" id="count-result-count"></span></div><div class="modal-body"><div style="overflow:auto;max-height:none"><table class="inv-table"><thead><tr><th>Date</th><th>Ingredient</th><th>System</th><th>Actual</th><th>Variance</th><th>Reason</th><th>Counted by</th></tr></thead><tbody id="count-results"></tbody></table></div></div>', 'counts');
 const render=()=>{const from=$('count-from').value,to=$('count-to').value,item=$('count-item').value,variance=$('count-variance').value,q=$('count-search').value.trim().toLowerCase();const shown=data.filter(x=>{const day=new Date(x.counted_at).toLocaleDateString('en-CA',{timeZone:'Asia/Manila'});return(!from||day>=from)&&(!to||day<=to)&&(item==='all'||x.item_id===item)&&(variance==='all'||(variance==='variance'?Number(x.variance)!==0:Number(x.variance)===0))&&(!q||[x.reason,x.counted_by_name,name(x.item_id)].some(v=>String(v||'').toLowerCase().includes(q)))});$('count-result-count').textContent='Showing '+shown.length+' of '+data.length;$('count-results').innerHTML=shown.map(x=>'<tr><td>'+new Date(x.counted_at).toLocaleString('en-PH',{timeZone:'Asia/Manila'})+'</td><td>'+esc(name(x.item_id))+'</td><td>'+fmt(x.system_quantity/Number(x.purchase_conversion_to_base||1))+' '+esc(x.purchase_unit)+'</td><td>'+fmt(x.actual_purchase_quantity)+' '+esc(x.purchase_unit)+'</td><td>'+fmt(x.variance/Number(x.purchase_conversion_to_base||1))+' '+esc(x.purchase_unit)+'</td><td>'+esc(x.reason||'—')+'</td><td>'+esc(x.counted_by_name||'—')+'</td></tr>').join('')||'<tr><td colspan="7" class="inv-empty">No stock counts match the selected filters.</td></tr>'};
 ['count-from','count-to','count-item','count-variance','count-search'].forEach(id=>$(id).addEventListener(id==='count-search'?'input':'change',render));
 $('count-clear').onclick=()=>{['count-from','count-to'].forEach(id=>$(id).value='');$('count-item').value='all';$('count-variance').value='all';$('count-search').value='';render()};render();
}

function recipeCostingViewCss(){
 if($('recipe-costing-view-css'))return;
 const st=document.createElement('style');st.id='recipe-costing-view-css';
 st.textContent=`
 /* Recipe costing: high-contrast, restrained report styling */
 .recipe-profit-wrap{margin-top:22px;border:1px solid #d7dbd1;border-radius:10px;background:#fff;overflow:hidden;color:#24291f}
 .recipe-profit-head{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:19px 22px;background:#fff;border-bottom:2px solid #3b432f}
 .recipe-profit-head h4{margin:0;color:#262d21;font-size:20px;font-weight:800;letter-spacing:-.02em}
 .recipe-profit-head p{margin:5px 0 0;color:#5f6659;font-size:12px;line-height:1.5}
 .recipe-profit-status{display:inline-flex;align-items:center;border:1px solid #647254;border-radius:4px;padding:6px 9px;background:#eef1e9;color:#34412b;font-size:10px;font-weight:800;letter-spacing:.04em}
 .recipe-profit-status.incomplete{border-color:#a46c24;background:#fff5e6;color:#75470e}
 .recipe-report-section{padding:19px 22px;border-bottom:1px solid #dfe3da}
 .recipe-report-section:last-child{border-bottom:0}
 .recipe-report-title{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 13px}
 .recipe-report-title strong{font-size:14px;font-weight:800;color:#293123}
 .recipe-report-title span{font-size:11px;color:#5d6557}
 .recipe-cost-total{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 15px;margin-bottom:13px;background:#f4f6f1;border:1px solid #d7ddd0;border-left:4px solid #596849;border-radius:4px}
 .recipe-cost-total span{font-size:12px;color:#394332;font-weight:750}
 .recipe-cost-total strong{font-size:23px;line-height:1.15;color:#273321;font-variant-numeric:tabular-nums}
 .recipe-report-table-wrap{width:100%;overflow-x:auto;border:1px solid #d9ded5;border-radius:5px}
 .recipe-report-table{width:100%;border-collapse:collapse;font-size:12px;min-width:570px}
 .recipe-report-table th{padding:11px 13px;background:#39432f;color:#fff;text-align:left;font-size:10px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;border-bottom:1px solid #293222;white-space:nowrap}
 .recipe-report-table td{padding:12px 13px;border-bottom:1px solid #e0e4dc;color:#30372d;vertical-align:middle;background:#fff}
 .recipe-report-table tbody tr:nth-child(even) td{background:#f6f7f4}
 .recipe-report-table tbody tr:hover td{background:inherit}
 .recipe-report-table tbody tr:last-child td{border-bottom:0}
 .recipe-report-table .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
 .recipe-report-table .ingredient{font-weight:750;color:#242c20}
 .recipe-report-table .muted{color:#5d6559}
 .recipe-report-table .missing{color:#75470e;font-weight:800;background:#fff0d8;padding:4px 7px;border-radius:3px}
 .recipe-profit-comparison{width:100%;border-collapse:collapse;min-width:620px;font-size:12px}
 .recipe-profit-comparison th,.recipe-profit-comparison td{padding:12px 14px;border-bottom:1px solid #dfe3da;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
 .recipe-profit-comparison thead th{background:#39432f;color:#fff;font-size:10px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;border-bottom:1px solid #293222}
 .recipe-profit-comparison th:first-child,.recipe-profit-comparison td:first-child{text-align:left;white-space:normal}
 .recipe-profit-comparison tbody th{font-weight:700;color:#333b2e;background:#f3f5f0}
 .recipe-profit-comparison tbody tr:nth-child(even) td{background:#f6f7f4}
 .recipe-profit-comparison td{color:#252c22}
 .recipe-profit-comparison .walk-head,.recipe-profit-comparison .grab-head{color:#fff}
 .recipe-profit-comparison .profit-row th,.recipe-profit-comparison .profit-row td{background:#35412d!important;color:#fff!important;font-weight:850;border-top:2px solid #263120;border-bottom:0}
 .recipe-profit-comparison .profit-row td{font-size:17px}
 .recipe-profit-comparison .profit-row td.incomplete-value{font-size:13px;color:#fff1d8!important}
 .recipe-profit-foot{padding:13px 22px;background:#f5f6f3;border-top:1px solid #dfe3da;color:#4c5547;font-size:11px;line-height:1.6}
 .recipe-profit-missing{margin:14px 22px 18px;padding:12px 14px;border:1px solid #e5c995;border-left:4px solid #a46c24;border-radius:4px;background:#fff7e9;color:#68440f;font-size:12px;line-height:1.55}
 .recipe-browser-left,.recipe-browser-right{border:1px solid #d9ded5;border-radius:9px;box-shadow:none}
 .recipe-browser-head{padding:16px;background:#f5f6f3;border-bottom:1px solid #d9ded5}
 .recipe-browser-head strong{font-size:14px;color:#293123}
 .recipe-browser-head input,.recipe-browser-head select{border:1px solid #bfc7b7;border-radius:5px;color:#252c22;background:#fff}
 .recipe-product-list{padding:8px;background:#fff}
 .recipe-product-card{border:1px solid transparent;border-bottom:1px solid #e6e9e3;border-radius:4px;padding:11px}
 .recipe-product-card:hover{background:#f4f6f1;border-color:#d4dbcd}
 .recipe-product-card.active{background:#e9eee3;border:1px solid #687957;box-shadow:inset 4px 0 #46583a}
 .recipe-product-meta strong{color:#252d21;font-size:13px}
 .recipe-product-meta span{color:#596253;font-size:11px}
 .recipe-detail-head{background:#fff;border-bottom:1px solid #dfe3da}
 .recipe-detail-head h4{color:#252d21}
 .recipe-detail-head p{color:#596253}
 .recipe-detail-body{background:#fff}
 .recipe-size-tab{border:1px solid #aeb8a4;border-radius:5px;color:#35412d;background:#fff;padding:9px 13px}
 .recipe-size-tab.active{background:#39432f;border-color:#39432f;color:#fff}
 .recipe-editor-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 12px;padding:13px 14px;background:#f5f6f3;border:1px solid #dfe3da;border-radius:6px}
 .recipe-editor-toolbar strong{display:block;color:#293123;font-size:13px;font-weight:800}
 .recipe-editor-toolbar p{margin:4px 0 0;color:#596253;font-size:11px;line-height:1.45}
 .recipe-editor-toolbar #recipe-add-line{margin:0;white-space:nowrap}
 #recipe-lines{display:grid;gap:9px}
 .recipe-detail-body .recipe-row{display:grid!important;grid-template-columns:minmax(190px,1.5fr) minmax(110px,.55fr) minmax(105px,.55fr) minmax(170px,.9fr) 42px!important;gap:10px!important;align-items:end!important;margin:0!important;padding:12px;background:#f7f8f5;border:1px solid #dfe3da;border-radius:6px}
 .recipe-detail-body .recipe-row label{display:block;margin:0 0 6px;color:#3b4435;font-size:11px;font-weight:750}
 .recipe-detail-body .recipe-row input,.recipe-detail-body .recipe-row select{width:100%;min-width:0;min-height:42px;padding:9px 10px;border:1px solid #bfc7b7;border-radius:5px;background:#fff;color:#252c22;font:inherit;font-size:12px}
 .recipe-detail-body .recipe-row input:focus,.recipe-detail-body .recipe-row select:focus,.recipe-browser-head input:focus,.recipe-browser-head select:focus{outline:2px solid #77896a;outline-offset:1px;border-color:#596b49}
 .recipe-detail-body .recipe-row .recipe-line-cost{align-self:center;color:#303a29;font-size:11px;font-weight:750;line-height:1.4}
 .recipe-detail-body .recipe-row .recipe-remove{min-width:38px;min-height:40px;padding:6px 10px;border:1px solid #d6b9b4;background:#fff;color:#873c32;border-radius:5px;font-size:18px}
 #recipe-add-line{margin-top:11px;border:1px solid #9da992;background:#fff;color:#35412d;border-radius:5px}
 #recipe-add-line:hover{background:#f0f3ec}
 #recipe-save{min-width:140px}
 .recipe-empty{color:#596253}
 @media(max-width:850px){.recipe-detail-body .recipe-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}.recipe-detail-body .recipe-row>div:first-child,.recipe-detail-body .recipe-row .recipe-line-cost{grid-column:1/-1}.recipe-detail-body .recipe-row .recipe-remove{grid-column:2;justify-self:end;width:100%}}
 @media(max-width:650px){.recipe-profit-head{padding:15px}.recipe-report-section{padding:15px 12px}.recipe-profit-head h4{font-size:18px}.recipe-cost-total strong{font-size:20px}.recipe-profit-foot{padding:12px}.recipe-profit-missing{margin:12px}.recipe-detail-body{padding:12px}.recipe-detail-body .recipe-row{padding:10px;gap:8px!important}}
 
 .recipe-profit-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:20px 22px;background:#f5f7f2;border-bottom:1px solid #e6eae2}
 .recipe-profit-head h4{margin:0;color:#30392b;font-size:19px;font-weight:800;letter-spacing:-.025em}
 .recipe-profit-head p{margin:5px 0 0;color:#747b6d;font-size:12px;line-height:1.5}
 .recipe-profit-status{display:inline-flex;align-items:center;border-radius:7px;padding:7px 10px;background:#e8f0e4;color:#4d6840;font-size:10px;font-weight:800;letter-spacing:.04em}
 .recipe-profit-status.incomplete{background:#fff1dc;color:#98621d}
 .recipe-report-section{padding:19px 22px;border-bottom:1px solid #e9ece6}
 .recipe-report-section:last-child{border-bottom:0}
 .recipe-report-title{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 12px}
 .recipe-report-title strong{font-size:13px;font-weight:800;color:#343d2d}
 .recipe-report-title span{font-size:11px;color:#818779}
 .recipe-cost-total{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 15px;margin-bottom:13px;background:#f7f9f5;border:1px solid #e7ebe3;border-radius:9px}
 .recipe-cost-total span{font-size:12px;color:#687060;font-weight:700}
 .recipe-cost-total strong{font-size:22px;line-height:1.15;color:#303b29;font-variant-numeric:tabular-nums}
 .recipe-report-table-wrap{width:100%;overflow-x:auto}
 .recipe-report-table{width:100%;border-collapse:collapse;font-size:12px;min-width:570px}
 .recipe-report-table th{padding:10px 12px;background:#f5f7f2;color:#707869;text-align:left;font-size:10px;font-weight:800;letter-spacing:.045em;text-transform:uppercase;border-bottom:1px solid #e5e9e1;white-space:nowrap}
 .recipe-report-table td{padding:11px 12px;border-bottom:1px solid #edf0ea;color:#4c5346;vertical-align:middle}
 .recipe-report-table tbody tr:last-child td{border-bottom:0}
 .recipe-report-table .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
 .recipe-report-table .ingredient{font-weight:750;color:#343b30}
 .recipe-report-table .muted{color:#92988d}
 .recipe-report-table .missing{color:#98621d;font-weight:700}
 .recipe-profit-comparison{width:100%;border-collapse:collapse;min-width:620px;font-size:12px}
 .recipe-profit-comparison th,.recipe-profit-comparison td{padding:12px 14px;border-bottom:1px solid #e9ede6;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
 .recipe-profit-comparison thead th{background:#f5f7f2;color:#707869;font-size:10px;font-weight:800;letter-spacing:.045em;text-transform:uppercase}
 .recipe-profit-comparison th:first-child,.recipe-profit-comparison td:first-child{text-align:left;white-space:normal}
 .recipe-profit-comparison tbody th{font-weight:650;color:#626a5b}
 .recipe-profit-comparison td{color:#3d4537}
 .recipe-profit-comparison .walk-head{color:#4e6a40}
 .recipe-profit-comparison .grab-head{color:#98652b}
 .recipe-profit-comparison .profit-row th,.recipe-profit-comparison .profit-row td{background:#f7f9f5;font-weight:850;color:#34432d;border-top:1px solid #dfe6d9}
 .recipe-profit-comparison .profit-row td{font-size:17px}
 .recipe-profit-comparison .profit-row td.incomplete-value{font-size:13px;color:#9a6b2b}
 .recipe-profit-foot{padding:13px 22px;background:#fafbf9;color:#7e8578;font-size:10px;line-height:1.6}
 .recipe-profit-missing{margin:14px 22px 18px;padding:12px 14px;border-radius:8px;background:#fff5e7;color:#8b5d20;font-size:11px;line-height:1.55}
 @media(max-width:650px){.recipe-profit-head{padding:16px}.recipe-report-section{padding:15px 13px}.recipe-profit-head h4{font-size:17px}.recipe-cost-total strong{font-size:20px}.recipe-profit-foot{padding:12px 14px}.recipe-profit-missing{margin:12px 13px 15px}}
 /* Recipe workspace: single responsive design system */
 .recipe-browser{grid-template-columns:minmax(280px,340px) minmax(0,1fr)!important;gap:18px!important}
 .recipe-browser-left,.recipe-browser-right{border:1px solid #e2e8de!important;border-radius:14px!important;box-shadow:0 4px 16px rgba(35,48,28,.05)!important}
 .recipe-browser-head{padding:17px!important;background:#f8faf6!important;border-bottom:1px solid #e8ede5!important}
 .recipe-browser-head strong{font-size:13px!important;font-weight:800!important}
 .recipe-browser-head input,.recipe-browser-head select{min-height:42px!important;border:1px solid #dce3d7!important;border-radius:9px!important}
 .recipe-product-list{padding:9px!important}
 .recipe-product-card{border-radius:10px!important;padding:11px!important}
 .recipe-product-card.active{background:#eff4ea!important;border-color:#cbd7c0!important;box-shadow:inset 3px 0 #536844!important}
 .recipe-detail-head{padding:20px 22px!important;border-bottom:1px solid #edf0eb!important}
 .recipe-detail-head h4{font-size:20px!important;line-height:1.3!important}
 .recipe-detail-body{padding:22px!important}
 .recipe-size-tabs{gap:8px!important;margin:0 0 20px!important}
 .recipe-size-tab{min-height:38px!important;border-radius:9px!important}
 .recipe-editor-toolbar{margin:0 0 16px!important;padding:16px 18px!important;background:#f7f9f5!important;border:1px solid #e5eae1!important;border-radius:11px!important}
 .recipe-editor-toolbar p{margin:5px 0 0!important;line-height:1.5!important}
 #recipe-add-line{min-height:40px!important;margin:0!important;border:1px solid #cbd6c2!important;border-radius:9px!important;background:#fff!important;color:#3c4b32!important;font-weight:750!important}
 #recipe-lines{display:grid!important;gap:10px!important}
 .recipe-detail-body .recipe-row{position:relative!important;display:grid!important;grid-template-columns:minmax(170px,1.4fr) minmax(95px,.55fr) minmax(100px,.6fr) minmax(145px,.9fr)!important;gap:12px!important;align-items:end!important;margin:0!important;padding:15px 60px 15px 15px!important;border:1px solid #e3e8df!important;border-radius:11px!important;background:#fff!important}
 .recipe-detail-body .recipe-row>div{min-width:0!important}
 .recipe-detail-body .recipe-row label{display:block!important;margin:0 0 7px!important;color:#687260!important;font-size:10px!important;font-weight:800!important;letter-spacing:.05em!important;text-transform:uppercase!important}
 .recipe-detail-body .recipe-row input,.recipe-detail-body .recipe-row select{width:100%!important;min-width:0!important;min-height:43px!important;box-sizing:border-box!important;padding:10px 11px!important;border:1px solid #dce3d7!important;border-radius:8px!important;background:#fff!important;font:inherit!important;font-size:13px!important}
 .recipe-detail-body .recipe-row .recipe-line-cost{align-self:center!important;min-width:0!important;color:#47533d!important;font-size:12px!important;font-weight:750!important;line-height:1.5!important;overflow-wrap:anywhere}
 .recipe-detail-body .recipe-row .recipe-remove{position:absolute!important;top:13px!important;right:13px!important;display:grid!important;place-items:center!important;width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;border:1px solid #efd8d4!important;border-radius:9px!important;background:#fff8f7!important;color:#a34e43!important;font-size:20px!important;line-height:1!important}
 #recipe-cost-summary{margin-top:26px!important}
 .recipe-profit-wrap{margin:0!important;border:1px solid #e0e6dc!important;border-radius:14px!important;box-shadow:0 4px 16px rgba(35,48,28,.05)!important}
 .recipe-profit-head{align-items:center!important;padding:21px 24px!important;background:#f7f9f5!important;border-bottom:1px solid #e7ece3!important}
 .recipe-profit-head h4{font-size:19px!important;line-height:1.3!important}
 .recipe-profit-head p{margin:6px 0 0!important}
 .recipe-profit-status{border-radius:999px!important;white-space:nowrap!important}
 .recipe-report-section{padding:24px!important;border-bottom:1px solid #edf0ea!important}
 .recipe-report-title{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:6px!important;margin:0 0 18px!important}
 .recipe-report-title strong{display:block!important;margin:0!important;font-size:15px!important;line-height:1.4!important;font-weight:800!important;color:#303b29!important}
 .recipe-report-title span{display:block!important;margin:0!important;font-size:11px!important;line-height:1.5!important;color:#858d7e!important}
 .recipe-cost-total{margin:0 0 18px!important;padding:16px 18px!important;border:1px solid #e1e8dc!important;border-left:4px solid #647b50!important;border-radius:10px!important;background:#f7f9f5!important}
 .recipe-cost-total strong{font-size:25px!important}
 .recipe-report-table-wrap{width:100%!important;overflow-x:auto!important;border:1px solid #e6ebe3!important;border-radius:10px!important}
 .recipe-report-table th,.recipe-profit-comparison thead th{padding:12px 14px!important;background:#f4f7f1!important;color:#707b67!important}
 .recipe-report-table td{padding:13px 14px!important}
 .recipe-report-table tbody tr:nth-child(even) td{background:#fafbf9!important}
 .recipe-profit-comparison .profit-row th,.recipe-profit-comparison .profit-row td{background:#edf3e9!important;color:#34442c!important}
 .recipe-profit-foot{padding:16px 24px!important;background:#fafbf9!important;line-height:1.65!important}
 .recipe-profit-missing{margin:0 24px 20px!important;padding:14px 16px!important;border-radius:9px!important;line-height:1.6!important}
 @media(max-width:1050px){
  .recipe-browser{grid-template-columns:minmax(240px,290px) minmax(0,1fr)!important;gap:14px!important}
  .recipe-detail-body{padding:16px!important}
  .recipe-detail-body .recipe-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}
  .recipe-detail-body .recipe-row>div:first-child,.recipe-detail-body .recipe-row .recipe-line-cost{grid-column:1/-1!important}
 }
 @media(max-width:760px){
  .recipe-browser{grid-template-columns:minmax(0,1fr)!important}
  .recipe-product-list{max-height:300px!important;min-height:0!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}
  .recipe-detail-body{padding:14px!important}
  .recipe-detail-body .recipe-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;padding:13px 54px 13px 13px!important;gap:10px!important}
  .recipe-detail-body .recipe-row>div:first-child,.recipe-detail-body .recipe-row .recipe-line-cost{grid-column:1/-1!important}
  .recipe-detail-body .recipe-row .recipe-remove{top:11px!important;right:11px!important}
  .recipe-report-section{padding:18px 15px!important}
  .recipe-profit-head{padding:17px!important}
  .recipe-profit-foot{padding:14px 17px!important}
  .recipe-profit-missing{margin:0 15px 16px!important}
 }
 @media(max-width:480px){
  .recipe-product-list{grid-template-columns:minmax(0,1fr)!important}
  .recipe-editor-toolbar{display:flex!important;align-items:stretch!important;flex-direction:column!important}
  .recipe-editor-toolbar #recipe-add-line{width:100%!important}
  .recipe-report-title{margin-bottom:16px!important}
  .recipe-cost-total strong{font-size:22px!important}
 }
 /* Selling price & projected profit: deliberate financial comparison table */
 .recipe-profit-comparison{
  width:100%!important;min-width:0!important;table-layout:fixed!important;
  border-collapse:separate!important;border-spacing:0!important;
  font-size:13px!important;color:#3b4037!important;
 }
 .recipe-profit-comparison thead th{
  padding:15px 18px!important;background:#f5f7f2!important;
  border-bottom:1px solid #e4e9df!important;text-align:right!important;
  font-size:11px!important;font-weight:800!important;letter-spacing:.045em!important;
  text-transform:uppercase!important;white-space:normal!important;
 }
 .recipe-profit-comparison thead th:first-child{
  width:46%!important;text-align:left!important;color:#747b6d!important;
 }
 .recipe-profit-comparison thead th.walk-head{background:#f0f5ec!important;color:#526b43!important}
 .recipe-profit-comparison thead th.grab-head{background:#fbf4e9!important;color:#94652c!important}
 .recipe-profit-comparison tbody th{
  width:46%!important;padding:14px 18px!important;text-align:left!important;
  background:#fff!important;color:#646b5e!important;font-weight:600!important;
  border-bottom:1px solid #edf0e9!important;line-height:1.4!important;
 }
 .recipe-profit-comparison tbody td{
  padding:14px 18px!important;text-align:right!important;white-space:nowrap!important;
  font-variant-numeric:tabular-nums!important;color:#343a30!important;
  border-bottom:1px solid #edf0e9!important;background:#fff!important;
 }
 .recipe-profit-comparison tbody tr:nth-child(even):not(.profit-row) th,
 .recipe-profit-comparison tbody tr:nth-child(even):not(.profit-row) td{background:#fafbf9!important}
 .recipe-profit-comparison tbody tr:last-child th,
 .recipe-profit-comparison tbody tr:last-child td{border-bottom:0!important}
 .recipe-profit-comparison .profit-row th,
 .recipe-profit-comparison .profit-row td{
  padding-top:17px!important;padding-bottom:17px!important;
  background:#edf3e9!important;color:#34442c!important;
  border-top:1px solid #dfe7d8!important;border-bottom:0!important;
 }
 .recipe-profit-comparison .profit-row th{font-weight:850!important}
 .recipe-profit-comparison .profit-row td{font-size:16px!important;font-weight:850!important;letter-spacing:-.02em!important}
 .recipe-profit-comparison .profit-row td.incomplete-value{font-size:13px!important;color:#9a6b2b!important}
 @media(max-width:560px){
  .recipe-profit-comparison{font-size:11px!important}
  .recipe-profit-comparison thead th{padding:12px 9px!important;font-size:9px!important}
  .recipe-profit-comparison thead th:first-child,.recipe-profit-comparison tbody th{width:42%!important}
  .recipe-profit-comparison tbody th{padding:12px 9px!important;font-size:10px!important}
  .recipe-profit-comparison tbody td{padding:12px 8px!important;font-size:11px!important}
  .recipe-profit-comparison .profit-row td{font-size:13px!important}
 } }

 `;
 document.head.appendChild(st);
}
async function recipeModal(){
 currentWorkspace='menu';currentInventoryView='recipes';
 css();recipeCostingViewCss();
 if(!isSuperuser()){toast('Only superusers can manage recipes.');return}
 try{await load()}catch(err){console.error('Could not load ingredients for recipe costing:',err);toast('Could not load inventory ingredients: '+(err?.message||'database error'));return}
 const products=Array.isArray(MENU?.products)?MENU.products:[],addons=Array.isArray(ADDONS)?ADDONS:[];
 const targets='<option value="">Choose…</option>'+products.filter(p=>p.active!==false).flatMap(p=>Object.keys(p.sizes||{}).map(s=>'<option value="'+esc(p.id)+'|'+esc(s)+'">'+esc(p.name)+' · '+esc(s)+'</option>')).join('')+addons.filter(a=>a.active!==false).map(a=>'<option value="addon|'+esc(a.id)+'">Add-on · '+esc(a.name)+'</option>').join('');
 openInventoryView('<div class="modal-head"><h3>Recipes &amp; costing</h3><div class="msub">Set ingredient quantities per drink size or add-on. Costs are calculated from each ingredient’s latest purchase price and pack conversion.</div></div><div class="modal-body"><div class="recipe-browser"><aside class="recipe-browser-left"><div class="recipe-browser-head"><strong>Menu products</strong><input id="recipe-product-search" placeholder="Search products…" aria-label="Search products"><select id="recipe-category-filter"><option value="all">All categories</option></select></div><div class="recipe-product-list" id="recipe-product-list"></div></aside><section class="recipe-browser-right"><div class="recipe-detail-head" id="recipe-detail-head"><div class="recipe-empty">Select a product from the list to manage its recipe.</div></div><div class="recipe-detail-body"><div class="recipe-size-tabs" id="recipe-size-tabs"></div><select id="recipe-target" style="display:none" aria-hidden="true">'+targets+'</select><div id="recipe-editor"><div class="recipe-empty">Choose a product or add-on to begin.</div></div></div></section></div></div><div class="modal-foot"><button class="btn btn-primary" id="recipe-save">Save recipe</button></div>', 'recipes', $('menu-content'), 'menu');
 const items=rows.filter(x=>x.active);
 const editor=$('recipe-editor'),productList=$('recipe-product-list'),searchBox=$('recipe-product-search'),categoryFilter=$('recipe-category-filter'),sizeTabs=$('recipe-size-tabs'),detailHead=$('recipe-detail-head');
 let selectedBrowserKey='';
 const productCategories=[...new Set(products.filter(p=>p.active!==false).map(p=>p.category||'Uncategorized'))].sort((a,b)=>a.localeCompare(b));
 categoryFilter.innerHTML='<option value="all">All categories</option>'+productCategories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 const browserEntries=[...products.filter(p=>p.active!==false).map(p=>({key:String(p.id),name:p.name,category:p.category||'Uncategorized',image:p.image||'',kind:'product',item:p})),...addons.filter(a=>a.active!==false).map(a=>({key:'addon|'+a.id,name:a.name,category:'Add-ons',image:'',kind:'addon',item:a}))].sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
 const recipeStatusResult=await supabaseClient.from('inventory_recipe_lines').select('product_id,product_size,addon_id,recipe_type');
 if(recipeStatusResult.error){toast('Could not load recipe status: '+recipeStatusResult.error.message)}
 const recipeSizeMap=new Map(),recipeAddonSet=new Set();
 (recipeStatusResult.data||[]).forEach(line=>{
  if(line.recipe_type==='product'&&line.product_id&&line.product_size){
   const key=String(line.product_id);if(!recipeSizeMap.has(key))recipeSizeMap.set(key,new Set());recipeSizeMap.get(key).add(String(line.product_size));
  }else if(line.recipe_type==='addon'&&line.addon_id){recipeAddonSet.add(String(line.addon_id))}
 });
 const recipeStatus=entry=>{
  if(recipeStatusResult.error)return {label:'Status unavailable',className:'not-configured'};
  if(entry.kind==='addon')return recipeAddonSet.has(String(entry.item.id))?{label:'Configured',className:'configured'}:{label:'Not configured',className:'not-configured'};
  const sizes=Object.keys(entry.item.sizes||{}),configured=recipeSizeMap.get(String(entry.item.id))||new Set(),count=sizes.filter(size=>configured.has(String(size))).length;
  if(count===0)return {label:'Not configured',className:'not-configured'};
  if(count<sizes.length)return {label:'Incomplete',className:'incomplete'};
  return {label:'Configured',className:'configured'};
 };
 const renderBrowserList=()=>{const q=searchBox.value.trim().toLowerCase(),cat=categoryFilter.value;const visible=browserEntries.filter(x=>(cat==='all'||x.category===cat)&&(!q||x.name.toLowerCase().includes(q)||x.category.toLowerCase().includes(q)));productList.innerHTML=visible.map(x=>{const status=recipeStatus(x);return '<button type="button" class="recipe-product-card '+(selectedBrowserKey===x.key?'active':'')+'" data-recipe-key="'+esc(x.key)+'">'+(x.image?'<img class="recipe-product-thumb" src="'+esc(x.image)+'" alt="">':'<div class="recipe-product-thumb placeholder">☕</div>')+'<span class="recipe-product-meta"><strong>'+esc(x.name)+'</strong><span>'+esc(x.category)+(x.kind==='addon'?' · Add-on':'')+'</span><span class="recipe-status-badge '+status.className+'">'+status.label+'</span></span></button>'}).join('')||'<div class="recipe-empty">No products match your search.</div>';productList.querySelectorAll('[data-recipe-key]').forEach(b=>b.onclick=()=>selectBrowserEntry(b.dataset.recipeKey));};
 const updateDetail=()=>{const v=$('recipe-target').value;if(!v){detailHead.innerHTML='<div class="recipe-empty">Select a product from the list to manage its recipe.</div>';sizeTabs.innerHTML='';return}const addon=v.startsWith('addon|'),parts=v.split('|'),p=addon?addons.find(a=>a.id===parts[1]):products.find(x=>String(x.id)===parts[0]);if(!p)return;detailHead.innerHTML=(p.image?'<img class="recipe-detail-photo" src="'+esc(p.image)+'" alt="">':'<div class="recipe-detail-photo recipe-product-thumb placeholder">☕</div>')+'<div><h4>'+esc(p.name)+'</h4><p>'+esc(addon?'Add-on':'Menu item · '+(p.category||'Uncategorized'))+'</p></div>';if(addon){sizeTabs.innerHTML='<span class="inv-sub">Add-on recipe</span>';return}const sizes=Object.keys(p.sizes||{});sizeTabs.innerHTML=sizes.map(sz=>'<button type="button" class="recipe-size-tab '+(parts.slice(1).join('|')===sz?'active':'')+'" data-recipe-size="'+esc(sz)+'">'+esc(sz)+'</button>').join('');sizeTabs.querySelectorAll('[data-recipe-size]').forEach(b=>b.onclick=()=>{$('recipe-target').value=String(p.id)+'|'+b.dataset.recipeSize;updateDetail();loadTarget();renderBrowserList()});};
 const selectBrowserEntry=key=>{selectedBrowserKey=key;const entry=browserEntries.find(x=>x.key===key);if(!entry)return;if(entry.kind==='addon')$('recipe-target').value=key;else{const first=Object.keys(entry.item.sizes||{})[0];$('recipe-target').value=first?String(entry.item.id)+'|'+first:'';}updateDetail();renderBrowserList();loadTarget();};
 searchBox.oninput=renderBrowserList;categoryFilter.onchange=renderBrowserList;
 renderBrowserList();
 const money=n=>'₱'+Number(n).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
 editor.innerHTML='<div class="recipe-editor-toolbar"><div><strong>Ingredients per serving</strong><p>Enter a positive amount to consume an ingredient, or a negative amount to subtract it (for substitutions).</p></div><button type="button" class="inv-btn secondary" id="recipe-add-line">+ Add ingredient</button></div><div id="recipe-lines"></div><div id="recipe-cost-summary"></div>';
 const recipeLinesHost=$('recipe-lines'),summary=$('recipe-cost-summary');
 const ingredientCost=item=>{const price=item?.purchase_price,conversion=Number(item?.purchase_conversion_to_base??item?.purchase_conversion??item?.conversion_to_base);return price!==null&&price!==undefined&&price!==''&&Number.isFinite(Number(price))&&Number(price)>=0&&Number.isFinite(conversion)&&conversion>0?Number(price)/conversion:null};
 const addLine=(id='',qty='',optional=false)=>{const row=document.createElement('div');row.className='inv-modal-grid recipe-row';row.style.cssText='';row.innerHTML='<div><label>Ingredient</label><select class="recipe-item"><option value="">Choose ingredient…</option>'+items.map(x=>'<option value="'+x.id+'" '+(x.id===id?'selected':'')+'>'+esc(x.name)+' ('+unitLabel(consumptionUnit(x))+')</option>').join('')+'</select></div><div><label>Qty / unit</label><input class="recipe-qty" type="number" step="0.001" value="'+esc(qty)+'"></div><div><label>Optional?</label><select class="recipe-optional"><option value="false" '+(!optional?'selected':'')+'>No</option><option value="true" '+(optional?'selected':'')+'>Yes</option></select></div><div class="recipe-line-cost inv-sub">Cost: —</div><button type="button" class="inv-btn secondary recipe-remove">×</button>';row.querySelector('.recipe-remove').onclick=()=>{row.remove();renderCosting()};row.querySelectorAll('select,input').forEach(el=>el.addEventListener('input',renderCosting));recipeLinesHost.appendChild(row);renderCosting()};
 const selectedTarget=()=>{const v=$('recipe-target').value;if(!v)return null;const parts=v.split('|'),addon=v.startsWith('addon|');if(addon){const a=addons.find(x=>x.id===parts[1]);return a?{addon:true,item:a,name:a.name,walkPrice:Number(a.price)||0,grabPrice:Number(a.grabPrice??a.price)||0}:null}const product=products.find(x=>x.id===parts[0]),size=parts.slice(1).join('|');return product?{addon:false,item:product,name:product.name+' · '+size,walkPrice:Number(product.sizes?.[size])||0,grabPrice:Number(product.grabPrices?.[size]??product.sizes?.[size])||0}:null};
 const renderCosting=()=>{
  let total=0,missing=[],lines=0,ingredientRows=[];
  recipeLinesHost.querySelectorAll('.recipe-row').forEach(row=>{
   const item=items.find(x=>x.id===row.querySelector('.recipe-item')?.value);
   const qty=Number(row.querySelector('.recipe-qty')?.value);
   const unit=ingredientCost(item),out=row.querySelector('.recipe-line-cost');
   if(!item||!Number.isFinite(qty)||qty===0){out.textContent='Line cost: —';return}
   lines++;
   if(unit===null){
    missing.push(item.name);
    ingredientRows.push({name:item.name,qty,unit:consumptionUnit(item),unitCost:null,lineCost:null});
    out.textContent='Line cost: price not set';
    return;
   }
   const cost=unit*qty;total+=cost;
   ingredientRows.push({name:item.name,qty,unit:consumptionUnit(item),unitCost:unit,lineCost:cost});
   out.textContent='Line cost: '+money(cost)+' ('+money(unit)+' / '+unitLabel(consumptionUnit(item))+')';
  });
  const t=selectedTarget();
  if(!t){summary.innerHTML='<div class="inv-sub">Choose a product to see its recipe cost and projected profit.</div>';return}
  if(!lines){summary.innerHTML='<div class="inv-sub">Add recipe ingredients to calculate cost and profit.</div>';return}
  const incomplete=missing.length>0,walkProfit=t.walkPrice-total,grabCommission=t.grabPrice*.25,grabNet=t.grabPrice-grabCommission,grabProfit=grabNet-total;
  const walkMargin=t.walkPrice>0?walkProfit/t.walkPrice*100:null,grabMargin=grabNet>0?grabProfit/grabNet*100:null;
  const pct=n=>n===null?'—':n.toFixed(1)+'%';
  const amount=n=>incomplete?'—':money(n);
  const ingredientTable='<div class="recipe-report-table-wrap"><table class="recipe-report-table"><thead><tr><th>Ingredient</th><th class="num">Qty / serving</th><th class="num">Cost / unit</th><th class="num">Line cost</th></tr></thead><tbody>'+
   ingredientRows.map(x=>'<tr><td class="ingredient">'+esc(x.name)+'</td><td class="num">'+fmt(x.qty)+' '+esc(unitLabel(x.unit))+'</td><td class="num">'+(x.unitCost===null?'<span class="missing">Price missing</span>':money(x.unitCost)+' / '+esc(unitLabel(x.unit)))+'</td><td class="num">'+(x.lineCost===null?'<span class="missing">—</span>':money(x.lineCost))+'</td></tr>').join('')+
   '</tbody></table></div>';
  const comparison='<div class="recipe-report-table-wrap"><table class="recipe-profit-comparison"><thead><tr><th>Per serving</th><th class="walk-head">Walk-in</th><th class="grab-head">GrabFood</th></tr></thead><tbody>'+
   '<tr><th>Selling / listed price</th><td>'+money(t.walkPrice)+'</td><td>'+money(t.grabPrice)+'</td></tr>'+
   '<tr><th>Platform commission</th><td>—</td><td>− '+money(grabCommission)+'</td></tr>'+
   '<tr><th>Net proceeds</th><td>'+money(t.walkPrice)+'</td><td>'+money(grabNet)+'</td></tr>'+
   '<tr><th>Recipe ingredient cost</th><td>− '+money(total)+'</td><td>− '+money(total)+'</td></tr>'+
   '<tr class="profit-row"><th>Projected profit</th><td class="'+(incomplete?'incomplete-value':'')+'">'+amount(walkProfit)+'</td><td class="'+(incomplete?'incomplete-value':'')+'">'+amount(grabProfit)+'</td></tr>'+
   '<tr><th>Profit margin</th><td>'+(incomplete?'—':pct(walkMargin))+'</td><td>'+(incomplete?'—':pct(grabMargin))+'</td></tr>'+
   '</tbody></table></div>';
  summary.innerHTML='<section class="recipe-profit-wrap" aria-label="Cost and projected profit report">'+
   '<div class="recipe-profit-head"><div><h4>Cost &amp; projected profit</h4><p>'+esc(t.name)+' · Per serving</p></div><span class="recipe-profit-status '+(incomplete?'incomplete':'')+'">'+(incomplete?'COST INCOMPLETE':'COST CALCULATED')+'</span></div>'+
   '<section class="recipe-report-section"><div class="recipe-report-title"><strong>1. Ingredient cost breakdown</strong><span>Latest purchase prices · Per serving</span></div><div class="recipe-cost-total"><span>Total recipe cost</span><strong>'+money(total)+(incomplete?'*':'')+'</strong></div>'+ingredientTable+'</section>'+
   '<section class="recipe-report-section"><div class="recipe-report-title"><strong>2. Selling price &amp; projected profit</strong><span>Side-by-side channel comparison</span></div>'+comparison+'</section>'+
   (incomplete?'<div class="recipe-profit-missing"><strong>Action needed:</strong> Add a latest purchase price for '+missing.map(esc).join(', ')+'. Projected profit is hidden until every recipe ingredient has a valid price. The recipe cost shown is a partial total.</div>':'')+
   '<div class="recipe-profit-foot">Projected profit subtracts recipe ingredient cost only; packaging, labor, rent, utilities, and other operating expenses are not included. GrabFood commission is estimated at 25% of the listed price.</div></section>';
 };
 const loadTarget=async()=>{recipeLinesHost.innerHTML='';summary.innerHTML='';const v=$('recipe-target').value;if(!v){renderCosting();return}const addon=v.startsWith('addon|'),parts=v.split('|');let q=supabaseClient.from('inventory_recipe_lines').select('item_id,quantity_per_unit,optional').eq('recipe_type',addon?'addon':'product');q=addon?q.eq('addon_id',parts[1]):q.eq('product_id',parts[0]).eq('product_size',parts.slice(1).join('|'));const r=await q;if(r.error){toast(r.error.message);return}(r.data||[]).forEach(x=>addLine(x.item_id,x.quantity_per_unit,x.optional));renderCosting()};
 $('recipe-target').onchange=()=>{updateDetail();loadTarget()};$('recipe-add-line').onclick=()=>addLine();
 $('recipe-save').onclick=async()=>{const target=$('recipe-target').value;if(!target){toast('Choose a product size or add-on.');return}const addon=target.startsWith('addon|'),parts=target.split('|'),payload=[];for(const row of recipeLinesHost.querySelectorAll('.recipe-row')){const item_id=row.querySelector('.recipe-item')?.value;if(!item_id)continue;const qty=Number(row.querySelector('.recipe-qty')?.value);if(!Number.isFinite(qty)||qty===0){toast('Enter a non-zero ingredient quantity. Use a negative value to subtract an ingredient.');return}payload.push({item_id,quantity_per_unit:qty,optional:row.querySelector('.recipe-optional')?.value==='true'})}if(!payload.length){toast('Add at least one ingredient.');return}const saved=await supabaseClient.rpc('hibi_save_inventory_recipe',{p_recipe_type:addon?'addon':'product',p_product_id:addon?null:parts[0],p_product_size:addon?null:parts.slice(1).join('|'),p_addon_id:addon?parts[1]:null,p_lines:payload});if(saved.error){toast(saved.error.message);return}await writeAudit('inventory_recipe_saved','recipe',target,'',{lines:payload.length});await refreshInventoryVariantAvailability();await loadTarget();renderBrowserList();toast('Recipe saved. Costing is calculated from current ingredient purchase prices.')};
 renderCosting();
}
let inventoryRealtime=null;
window.renderInventoryPage=()=>{
 currentWorkspace='inventory';currentInventoryView='overview';
 if(!inventoryRealtime&&supabaseClient){inventoryRealtime=supabaseClient.channel('hibi-inventory-live').on('postgres_changes',{event:'*',schema:'public',table:'inventory_balances'},()=>load().catch(console.error)).on('postgres_changes',{event:'*',schema:'public',table:'inventory_items'},()=>load().catch(console.error)).subscribe()}
 return load().catch(e=>{console.error(e);toast('Could not load inventory: '+e.message)});
};
window.renderInventorySubpage=(view)=>{
 currentInventoryView=view==='movements'?'movement':view;
 if(view==='warehouse')return warehouseModal();
 if(view==='movements'||view==='movement')return historyModal();
 if(view==='counts')return stockCountHistoryModal();
 if(view==='categories'&&isSuperuser())return categoryModal();
 return window.renderInventoryPage();
};
window.renderMenuRecipesPage=()=>recipeModal();
})();