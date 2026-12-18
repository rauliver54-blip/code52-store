const demoProducts=[
{id:"demo-1",name:"OVERSIZE TEE / 01",category:"tops",price:2490,tag:"NEW",meta:"BLACK / COTTON",photo:"p1",description:"Демонстрационная модель CODE52.",variants:[{id:"d1s",size:"S",stock:5},{id:"d1m",size:"M",stock:5},{id:"d1l",size:"L",stock:5},{id:"d1xl",size:"XL",stock:5}]},
{id:"demo-2",name:"HEAVYWEIGHT HOODIE",category:"tops",price:5490,tag:"DROP 01",meta:"STONE / OVERSIZE",photo:"p2",description:"Демонстрационная модель CODE52.",variants:[{id:"d2m",size:"M",stock:3},{id:"d2l",size:"L",stock:3},{id:"d2xl",size:"XL",stock:3}]},
{id:"demo-3",name:"WIDE LEG TROUSERS",category:"bottoms",price:3990,tag:"",meta:"GRAPHITE / RELAXED",photo:"p3",description:"Демонстрационная модель CODE52.",variants:[{id:"d3s",size:"S",stock:3},{id:"d3m",size:"M",stock:3},{id:"d3l",size:"L",stock:3}]},
{id:"demo-4",name:"STRUCTURE CAP",category:"accessories",price:1690,tag:"LIMITED",meta:"BLACK / ONE SIZE",photo:"p4",description:"Демонстрационная модель CODE52.",variants:[{id:"d4one",size:"ONE SIZE",stock:10}]}
];
let products=[...demoProducts],cart=[],activeCategory="all",supabaseClient=null,selectedProduct=null,selectedVariant=null,modalQuantity=1;
const $=s=>document.querySelector(s),money=n=>new Intl.NumberFormat("ru-RU").format(n)+" ₽";
const escapeHTML=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function renderProducts(){
 const q=($("#searchInput").value||"").toLowerCase();
 const list=products.filter(p=>(activeCategory==="all"||p.category===activeCategory)&&(p.name+" "+p.meta).toLowerCase().includes(q));
 $("#productGrid").innerHTML=list.map(p=>'<article class="product-card" data-open="'+escapeHTML(p.id)+'" tabindex="0" role="button" aria-label="Подробнее: '+escapeHTML(p.name)+'"><div class="product-photo '+escapeHTML(p.photo||"")+'">'+(p.image?'<img src="'+escapeHTML(p.image)+'" alt="'+escapeHTML(p.name)+'" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">':"")+(p.tag?'<span class="product-tag" style="--tag-bg:'+escapeHTML(/^#[0-9a-fA-F]{6}$/.test(p.tagBg||"")?p.tagBg:"#f4f3ef")+';--tag-color:'+escapeHTML(/^#[0-9a-fA-F]{6}$/.test(p.tagColor||"")?p.tagColor:"#080808")+';--tag-border:'+escapeHTML(/^#[0-9a-fA-F]{6}$/.test(p.tagBorder||"")?p.tagBorder:"#f4f3ef")+'">'+escapeHTML(p.tag)+'</span>':"")+'</div><div class="product-info"><div><div class="product-name">'+escapeHTML(p.name)+'</div><div class="product-meta">'+escapeHTML(p.meta)+'</div></div><div class="product-price">'+money(p.price)+'</div></div></article>').join("")||'<p class="empty-cart">Ничего не найдено.</p>';
}
function renderCart(){
 const count=cart.reduce((s,x)=>s+x.qty,0),total=cart.reduce((s,x)=>s+x.price*x.qty,0);
 $("#cartCount").textContent=count;$("#drawerCount").textContent="("+count+")";$("#cartTotal").textContent=money(total);
 $("#cartItems").innerHTML=cart.length?cart.map(x=>'<div class="cart-row"><div><strong>'+escapeHTML(x.name)+'</strong><br><span>Размер: '+escapeHTML(x.size)+' · '+x.qty+' × '+money(x.price)+'</span></div><div><strong>'+money(x.qty*x.price)+'</strong><br><button data-remove="'+escapeHTML(x.cartKey)+'">УДАЛИТЬ</button></div></div>').join(""):'<p class="empty-cart">Здесь пока пусто.</p>';
}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2000)}
function openProduct(id){
 const p=products.find(x=>String(x.id)===String(id));if(!p)return;
 selectedProduct=p;selectedVariant=null;modalQuantity=1;
 $("#modalName").textContent=p.name;$("#modalPrice").textContent=money(p.price);$("#modalDescription").textContent=p.description||"";
 $("#modalQty").textContent="1";$("#modalStock").textContent="";
 const imgs=p.images?.length?p.images:(p.image?[p.image]:[]);
 $("#modalGallery").innerHTML=imgs.length?imgs.map(src=>'<img src="'+escapeHTML(src)+'" alt="'+escapeHTML(p.name)+'">').join(""):'<div class="modal-placeholder">CODE52</div>';
 const variants=p.variants||[];
 $("#sizeOptions").innerHTML=variants.length?variants.map(v=>'<button type="button" class="size-option" data-variant="'+escapeHTML(v.id)+'" '+(Number(v.stock)<=0?'disabled':'')+'>'+escapeHTML(v.size)+(Number(v.stock)<=0?' · НЕТ':'')+'</button>').join(""):'<p class="modal-no-sizes">Размеры пока не добавлены. Свяжитесь с нами для уточнения наличия.</p>';
 $("#sizeHint").textContent=variants.length?"Выберите доступный вариант":"Нет вариантов";
 updateModalButton();
 $("#productModal").classList.add("open");$("#productModal").setAttribute("aria-hidden","false");document.body.classList.add("modal-open");
}
function closeProduct(){$("#productModal").classList.remove("open");$("#productModal").setAttribute("aria-hidden","true");document.body.classList.remove("modal-open")}
function updateModalButton(){
 const btn=$("#modalAdd");btn.disabled=!selectedVariant;btn.textContent=selectedVariant?"ДОБАВИТЬ В КОРЗИНУ — "+money(selectedProduct.price*modalQuantity):"ВЫБЕРИТЕ РАЗМЕР";
 if(selectedVariant){const remaining=Number(selectedVariant.stock);$("#modalStock").textContent="В наличии: "+remaining+" шт.";$("#qtyPlus").disabled=modalQuantity>=remaining}else{$("#modalStock").textContent="";$("#qtyPlus").disabled=false}
}

async function loadSiteDesignSettings(){
 if(!supabaseClient)return;
 try{
  const {data,error}=await supabaseClient.from("site_settings").select("settings").eq("setting_key","published").maybeSingle();
  if(error)throw error;
  const d=data?.settings;if(!d)return;
  const setText=(selector,value)=>{const node=$(selector);if(node&&typeof value==="string")node.textContent=value};
  setText(".hero-kicker",d.hero_kicker);setText(".hero-title",d.hero_title);setText(".hero-sub",d.hero_subtitle);
  const cta=$(".hero-content .button");if(cta){if(d.hero_button_text)cta.textContent=d.hero_button_text;if(d.hero_button_link)cta.setAttribute("href",d.hero_button_link)}
  if(typeof d.hero_image==="string"&&d.hero_image){try{const u=new URL(d.hero_image);if(u.protocol==="https:"){$(".hero-image").src=u.href}}catch{}}
  const root=document.documentElement;
  for(const [key,css] of [["background","--black"],["text","--white"],["surface","--surface"],["muted","--muted"]])if(/^#[0-9a-fA-F]{6}$/.test(d[key]||""))root.style.setProperty(css,d[key]);
  root.style.setProperty("--product-image-filter",d.product_filter==="grayscale"?"grayscale(100%)":"none");
 }catch(err){console.warn("CODE52 design settings:",err)}
}

async function loadSupabaseCatalog(){
 const cfg=window.CODE52_CONFIG||{};if(!window.supabase||!cfg.supabaseUrl||!cfg.supabaseAnonKey)return;
 try{
  supabaseClient=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
  const {data,error}=await supabaseClient.from("products").select("id,name,description,category,price_rub,is_featured,badge_text,product_images(storage_path,alt_text,sort_order),product_variants(id,size,color,stock_quantity,is_active)").eq("is_active",true).order("sort_order",{ascending:true});
  if(error)throw error;
  products=(data||[]).map(p=>{
   const images=(p.product_images||[]).sort((a,b)=>a.sort_order-b.sort_order).map(x=>supabaseClient.storage.from("product-images").getPublicUrl(x.storage_path).data.publicUrl);
   return {id:p.id,name:p.name,description:p.description,category:p.category,price:Number(p.price_rub),tag:p.badge_text||"",tagBg:p.badge_bg_color||"#f4f3ef",tagColor:p.badge_text_color||"#080808",tagBorder:p.badge_border_color||"#f4f3ef",meta:p.category,image:images[0]||null,images,photo:"",variants:(p.product_variants||[]).filter(v=>v.is_active).map(v=>({id:v.id,size:v.size,color:v.color,stock:v.stock_quantity}))};
  });
  renderProducts();
  await loadSiteDesignSettings();
 }catch(err){console.error("CODE52 catalog:",err);toast("Не удалось загрузить каталог из базы данных")}
}
$("#productGrid").addEventListener("click",e=>{const card=e.target.closest("[data-open]");if(card)openProduct(card.dataset.open)});
$("#productGrid").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-open]")){e.preventDefault();openProduct(e.target.dataset.open)}});
$("#sizeOptions").addEventListener("click",e=>{const b=e.target.closest("[data-variant]");if(!b||!selectedProduct)return;selectedVariant=selectedProduct.variants.find(v=>String(v.id)===b.dataset.variant);$("#sizeOptions").querySelectorAll(".size-option").forEach(x=>x.classList.toggle("selected",x===b));modalQuantity=1;$("#modalQty").textContent="1";updateModalButton()});
$("#qtyMinus").onclick=()=>{modalQuantity=Math.max(1,modalQuantity-1);$("#modalQty").textContent=modalQuantity;updateModalButton()};
$("#qtyPlus").onclick=()=>{if(selectedVariant&&modalQuantity<Number(selectedVariant.stock))modalQuantity++;$("#modalQty").textContent=modalQuantity;updateModalButton()};
$("#modalAdd").onclick=()=>{if(!selectedProduct||!selectedVariant)return;const cartKey=String(selectedProduct.id)+"_"+String(selectedVariant.id);const item=cart.find(x=>x.cartKey===cartKey);if(item)item.qty+=modalQuantity;else cart.push({...selectedProduct,size:selectedVariant.size,variantId:selectedVariant.id,cartKey,qty:modalQuantity});renderCart();closeProduct();toast("Добавлено в корзину")};
$("#productModalClose").onclick=closeProduct;$("#productModal").addEventListener("click",e=>{if(e.target===$("#productModal"))closeProduct()});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeProduct()});
$("#cartItems").addEventListener("click",e=>{const id=e.target.dataset.remove;if(!id)return;cart=cart.filter(x=>x.cartKey!==id);renderCart()});
$("#filters").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;activeCategory=b.dataset.category;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderProducts()});
const drawer=$("#cartDrawer"),overlay=$("#overlay");function openCart(){drawer.classList.add("open");overlay.classList.add("open")}function closeCart(){drawer.classList.remove("open");overlay.classList.remove("open")}
$("#cartOpen").onclick=openCart;$("#cartClose").onclick=closeCart;overlay.onclick=closeCart;
function openCheckout(){if(!cart.length){toast("Корзина пуста");return}if(!supabaseClient){toast("Сервис заказов пока недоступен");return}const subtotal=cart.reduce((s,x)=>s+x.price*x.qty,0);$("#checkoutSubtotal").textContent=money(subtotal);$("#checkoutTotal").textContent=money(subtotal);$("#checkoutResult").textContent="";$("#checkoutResult").className="checkout-result";$("#checkoutSubmit").disabled=false;$("#checkoutSubmit").textContent="ПОДТВЕРДИТЬ ЗАКАЗ ↗";$("#checkoutModal").classList.add("open");$("#checkoutModal").setAttribute("aria-hidden","false");document.body.classList.add("modal-open")}
function closeCheckout(){$("#checkoutModal").classList.remove("open");$("#checkoutModal").setAttribute("aria-hidden","true");document.body.classList.remove("modal-open")}
$("#checkoutBtn").onclick=()=>{closeCart();openCheckout()};$("#checkoutClose").onclick=closeCheckout;
$("#checkoutModal").addEventListener("click",e=>{if(e.target===$("#checkoutModal"))closeCheckout()});
$("#checkoutForm").addEventListener("submit",async e=>{e.preventDefault();if(!supabaseClient||!cart.length)return;const form=e.currentTarget,fd=new FormData(form),phone=String(fd.get("customer_phone")||"").trim();if(phone.replace(/\D/g,"").length<7){$("#checkoutResult").textContent="Проверьте номер телефона.";$("#checkoutResult").className="checkout-result error";return}const payload={customer_name:String(fd.get("customer_name")||"").trim(),customer_phone:phone,customer_email:String(fd.get("customer_email")||"").trim(),delivery_method:String(fd.get("delivery_method")||"manager"),delivery_address:String(fd.get("delivery_address")||"").trim(),customer_comment:String(fd.get("customer_comment")||"").trim(),items:cart.map(x=>({product_id:x.id,variant_id:x.variantId,quantity:x.qty}))};const btn=$("#checkoutSubmit");btn.disabled=true;btn.textContent="ОТПРАВКА...";$("#checkoutResult").textContent="";try{const {data,error}=await supabaseClient.functions.invoke("create-order",{body:payload});if(error)throw error;if(!data||!data.success)throw new Error(data?.error||"Не удалось создать заказ");$("#checkoutResult").textContent="Заказ №"+data.order_number+" принят. Менеджер свяжется с вами для подтверждения деталей.";$("#checkoutResult").className="checkout-result success";cart=[];renderCart();btn.textContent="ЗАКАЗ ПРИНЯТ"}catch(err){console.error("CODE52 order:",err);$("#checkoutResult").textContent=err.message||"Ошибка отправки. Попробуйте позже.";$("#checkoutResult").className="checkout-result error";btn.disabled=false;btn.textContent="ПОВТОРИТЬ ОТПРАВКУ ↗"}});

$("#menuToggle").onclick=()=>$("#nav").classList.toggle("open");$("#searchToggle").onclick=()=>{$("#searchPanel").classList.add("open");$("#searchInput").focus()};
$("#searchClose").onclick=()=>{$("#searchPanel").classList.remove("open");$("#searchInput").value="";renderProducts()};$("#searchInput").addEventListener("input",renderProducts);
$("#newsletterForm").onsubmit=e=>{e.preventDefault();$("#newsletterMessage").textContent="Спасибо! Подписка будет подключена перед запуском.";e.target.reset()};
renderProducts();renderCart();loadSupabaseCatalog();


/* Approved Urban Editorial header and mobile navigation behavior */
const siteHeader=$("#siteHeader");
if(siteHeader){
 const updateHeader=()=>siteHeader.classList.toggle("scrolled",window.scrollY>80);
 window.addEventListener("scroll",updateHeader,{passive:true});
 updateHeader();
}
$("#mobileCartOpen")?.addEventListener("click",openCart);
$("#nav")?.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>$("#nav").classList.remove("open")));
