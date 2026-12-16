const demoProducts=[
{id:"demo-1",name:"OVERSIZE TEE / 01",category:"tops",price:2490,tag:"NEW",meta:"BLACK / COTTON",photo:"p1"},
{id:"demo-2",name:"HEAVYWEIGHT HOODIE",category:"tops",price:5490,tag:"DROP 01",meta:"STONE / OVERSIZE",photo:"p2"},
{id:"demo-3",name:"WIDE LEG TROUSERS",category:"bottoms",price:3990,tag:"",meta:"GRAPHITE / RELAXED",photo:"p3"},
{id:"demo-4",name:"STRUCTURE CAP",category:"accessories",price:1690,tag:"LIMITED",meta:"BLACK / ONE SIZE",photo:"p4"}
];
let products=[...demoProducts],cart=[],activeCategory="all",supabaseClient=null;
const $=s=>document.querySelector(s),money=n=>new Intl.NumberFormat("ru-RU").format(n)+" ₽";
const escapeHTML=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function renderProducts(){
 const q=($("#searchInput").value||"").toLowerCase();
 const list=products.filter(p=>(activeCategory==="all"||p.category===activeCategory)&&(p.name+" "+p.meta).toLowerCase().includes(q));
 $("#productGrid").innerHTML=list.map(p=>'<article class="product-card"><div class="product-photo '+escapeHTML(p.photo||"")+'">'+(p.image?'<img src="'+escapeHTML(p.image)+'" alt="'+escapeHTML(p.name)+'" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">':"")+(p.tag?'<span class="product-tag">'+escapeHTML(p.tag)+'</span>':"")+'<button class="quick-add" data-add="'+escapeHTML(p.id)+'">БЫСТРО ДОБАВИТЬ +</button></div><div class="product-info"><div><div class="product-name">'+escapeHTML(p.name)+'</div><div class="product-meta">'+escapeHTML(p.meta)+'</div></div><div class="product-price">'+money(p.price)+'</div></div></article>').join("")||'<p class="empty-cart">Ничего не найдено.</p>';
}
function renderCart(){
 const count=cart.reduce((s,x)=>s+x.qty,0),total=cart.reduce((s,x)=>s+x.price*x.qty,0);
 $("#cartCount").textContent=count;$("#drawerCount").textContent="("+count+")";$("#cartTotal").textContent=money(total);
 $("#cartItems").innerHTML=cart.length?cart.map(x=>'<div class="cart-row"><div><strong>'+escapeHTML(x.name)+'</strong><br><span>'+x.qty+' × '+money(x.price)+'</span></div><div><strong>'+money(x.qty*x.price)+'</strong><br><button data-remove="'+escapeHTML(x.id)+'">УДАЛИТЬ</button></div></div>').join(""):'<p class="empty-cart">Здесь пока пусто.</p>';
}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2000)}
async function loadSupabaseCatalog(){
 const cfg=window.CODE52_CONFIG||{};
 if(!window.supabase||!cfg.supabaseUrl||!cfg.supabaseAnonKey)return;
 try{
  supabaseClient=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
  const {data,error}=await supabaseClient.from("products").select("id,name,category,price_rub,is_featured,product_images(storage_path,alt_text,sort_order)").eq("is_active",true).order("sort_order",{ascending:true});
  if(error)throw error;
  products=(data||[]).map(p=>{
   const firstImage=(p.product_images||[]).sort((a,b)=>a.sort_order-b.sort_order)[0];
   const image=firstImage?supabaseClient.storage.from("product-images").getPublicUrl(firstImage.storage_path).data.publicUrl:null;
   return {id:p.id,name:p.name,category:p.category,price:Number(p.price_rub),tag:p.is_featured?"FEATURED":"",meta:firstImage?.alt_text||p.category,image,photo:""};
  });
  renderProducts();
 }catch(err){console.error("CODE52 catalog:",err);toast("Не удалось загрузить каталог из базы данных")}
}
$("#productGrid").addEventListener("click",e=>{
 const id=e.target.dataset.add;if(!id)return;
 const p=products.find(x=>String(x.id)===String(id));if(!p)return;
 const item=cart.find(x=>String(x.id)===String(id));item?item.qty++:cart.push({...p,qty:1});
 renderCart();toast("Добавлено в корзину");
});
$("#cartItems").addEventListener("click",e=>{const id=e.target.dataset.remove;if(!id)return;cart=cart.filter(x=>String(x.id)!==String(id));renderCart()});
$("#filters").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;activeCategory=b.dataset.category;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderProducts()});
const drawer=$("#cartDrawer"),overlay=$("#overlay");
function openCart(){drawer.classList.add("open");overlay.classList.add("open")}
function closeCart(){drawer.classList.remove("open");overlay.classList.remove("open")}
$("#cartOpen").onclick=openCart;$("#cartClose").onclick=closeCart;overlay.onclick=closeCart;
$("#checkoutBtn").onclick=()=>toast("Оформление заказа пока не подключено");
$("#menuToggle").onclick=()=>$("#nav").classList.toggle("open");
$("#searchToggle").onclick=()=>{$("#searchPanel").classList.add("open");$("#searchInput").focus()};
$("#searchClose").onclick=()=>{$("#searchPanel").classList.remove("open");$("#searchInput").value="";renderProducts()};
$("#searchInput").addEventListener("input",renderProducts);
$("#newsletterForm").onsubmit=e=>{e.preventDefault();$("#newsletterMessage").textContent="Спасибо! Подписка будет подключена перед запуском.";e.target.reset()};
renderProducts();renderCart();loadSupabaseCatalog();
