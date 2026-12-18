let db=null,currentUser=null,productRows=[];
const el=id=>document.getElementById(id);
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rub=n=>new Intl.NumberFormat("ru-RU").format(Number(n)||0)+" ₽";
function message(id,text){el(id).textContent=text||""}
function showLogin(text=""){el("loginSection").classList.remove("hidden");el("adminApp").classList.add("hidden");message("loginMessage",text)}
function showAdmin(){el("loginSection").classList.add("hidden");el("adminApp").classList.remove("hidden");el("adminIdentity").textContent=currentUser?.email||"Администратор"}
async function verifyAdmin(user){
 const {data,error}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(error)throw error;
 if(data?.role!=="admin"){await db.auth.signOut();throw new Error("У этой учётной записи нет прав администратора.")}
 currentUser=user;showAdmin();await loadProducts();await loadDesign();
}
async function loadProducts(){
 message("catalogMessage","Загружаем каталог…");
 const {data,error}=await db.from("products").select("id,name,slug,description,category,price_rub,is_active,is_featured,badge_text,product_images(storage_path,sort_order),product_variants(id,size,stock_quantity,is_active)").order("created_at",{ascending:false});
 if(error){message("catalogMessage","Ошибка загрузки: "+error.message);return}
 productRows=data||[];renderProducts();message("catalogMessage",productRows.length+" товаров в базе");
}
function renderProducts(){
 const q=el("productSearch").value.trim().toLowerCase();
 const rows=productRows.filter(p=>(p.name+" "+p.slug).toLowerCase().includes(q));
 el("totalProducts").textContent=productRows.length;
 el("activeProducts").textContent=productRows.filter(p=>p.is_active).length;
 el("draftProducts").textContent=productRows.filter(p=>!p.is_active).length;
 el("productsBody").innerHTML=rows.length?rows.map(p=>{
  const image=(p.product_images||[]).sort((a,b)=>a.sort_order-b.sort_order)[0];
  const url=image?db.storage.from("product-images").getPublicUrl(image.storage_path).data.publicUrl:"";
  return '<tr><td>'+(url?'<img class="thumb" src="'+safe(url)+'" alt="">':'—')+'</td><td><b>'+safe(p.name)+'</b><br><span class="status">'+safe(p.slug)+'</span></td><td>'+safe(p.category)+'</td><td>'+rub(p.price_rub)+'</td><td>'+(p.is_active?"Опубликован":"Черновик")+'</td><td><button data-edit="'+safe(p.id)+'">Изменить</button><button data-delete="'+safe(p.id)+'">Удалить</button></td></tr>'
 }).join(""):'<tr><td colspan="6">Товаров пока нет. Добавьте первую позицию.</td></tr>';
}
function resetEditor(){el("productForm").reset();el("productId").value="";el("editorTitle").textContent="Новый товар";message("editorMessage","");el("productEditor").classList.add("hidden")}
function editProduct(id){
 const p=productRows.find(x=>x.id===id);if(!p)return;
 el("productId").value=p.id;el("productName").value=p.name;el("productSlug").value=p.slug;el("productCategory").value=p.category;el("productPrice").value=p.price_rub;el("productDescription").value=p.description||"";el("productBadge").value=p.badge_text||"";el("badgeBgColor").value=p.badge_bg_color||"#f4f3ef";el("badgeTextColor").value=p.badge_text_color||"#080808";el("badgeBorderColor").value=p.badge_border_color||"#f4f3ef";el("productSizes").value="";el("productFeatured").checked=p.is_featured;el("productActive").checked=p.is_active;el("productImage").value="";el("productSizes").value=(p.product_variants||[]).filter(v=>v.is_active).map(v=>v.size+":"+v.stock_quantity).join(", ");
 el("editorTitle").textContent="Редактировать товар";message("editorMessage","");el("productEditor").classList.remove("hidden");el("productEditor").scrollIntoView({behavior:"smooth"});
}
async function saveProduct(e){
 e.preventDefault();const id=el("productId").value;
 const sizesText=el("productSizes").value.trim();const variants=[];if(sizesText){for(const part of sizesText.split(",")){const match=part.trim().match(/^(.+?)\s*:\s*(\d+)$/);if(!match||Number(match[2])<0){message("editorMessage","Формат размеров: S:5, M:3, L:2. Остаток должен быть целым числом.");return}variants.push({size:match[1].trim().toUpperCase(),stock_quantity:Number(match[2]),is_active:true})}}const payload={name:el("productName").value.trim(),slug:el("productSlug").value.trim(),category:el("productCategory").value,price_rub:Number(el("productPrice").value),description:el("productDescription").value.trim(),badge_text:el("productBadge").value.trim(),badge_bg_color:el("badgeBgColor").value,badge_text_color:el("badgeTextColor").value,badge_border_color:el("badgeBorderColor").value,is_featured:el("productFeatured").checked,is_active:el("productActive").checked};
 if(!payload.name||!payload.slug||!Number.isInteger(payload.price_rub)||payload.price_rub<0){message("editorMessage","Проверьте название, slug и цену.");return}
 const button=el("saveProductBtn");button.disabled=true;message("editorMessage","Сохраняем товар…");
 try{
  let saved;
  if(id){const result=await db.from("products").update(payload).eq("id",id).select("id").single();if(result.error)throw result.error;saved=result.data}
  else{const result=await db.from("products").insert(payload).select("id").single();if(result.error)throw result.error;saved=result.data}
  const oldVariants=await db.from("product_variants").delete().eq("product_id",saved.id);if(oldVariants.error)throw oldVariants.error;if(variants.length){const inserted=await db.from("product_variants").insert(variants.map(v=>({...v,product_id:saved.id})));if(inserted.error)throw inserted.error}const file=el("productImage").files[0];
  if(file){
   if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("Фото должно быть JPG, PNG или WebP и не больше 8 МБ.");
   const cleanName=file.name.toLowerCase().replace(/[^a-z0-9.-]/g,"-");
   const path=saved.id+"/"+Date.now()+"-"+cleanName;
   const upload=await db.storage.from("product-images").upload(path,file,{upsert:false,contentType:file.type});
   if(upload.error)throw upload.error;
   const imageInsert=await db.from("product_images").insert({product_id:saved.id,storage_path:path,alt_text:payload.name,sort_order:0});
   if(imageInsert.error)throw imageInsert.error;
  }
  resetEditor();await loadProducts();message("catalogMessage","Товар сохранён.");
 }catch(err){message("editorMessage","Ошибка: "+(err.message||"не удалось сохранить"))}
 finally{button.disabled=false}
}
async function deleteProduct(id){
 const p=productRows.find(x=>x.id===id);if(!p||!confirm('Удалить товар «'+p.name+'»?'))return;
 message("catalogMessage","Удаляем…");const {error}=await db.from("products").delete().eq("id",id);
 if(error){message("catalogMessage","Ошибка удаления: "+error.message);return}
 await loadProducts();
}

const defaultDesign={hero_kicker:"INDEPENDENT STREETWEAR",hero_title:"CODE52",hero_subtitle:"DEFINED BY NO ONE.",hero_image:"",hero_button_text:"EXPLORE COLLECTION",hero_button_link:"#catalog",background:"#080808",text:"#f5f5f3",surface:"#141414",muted:"#929292",product_filter:"none"};
function designValue(id){return el(id).value.trim()}
function currentDesign(){return {hero_kicker:designValue("designKicker"),hero_title:designValue("designTitle"),hero_subtitle:designValue("designSubtitle"),hero_image:designValue("designHeroImage"),hero_button_text:designValue("designButtonText"),hero_button_link:designValue("designButtonLink"),background:designValue("designBg"),text:designValue("designText"),surface:designValue("designSurface"),muted:designValue("designMuted"),product_filter:designValue("designProductFilter")}}
function paintDesignPreview(){
 const d=currentDesign(),preview=el("designPreview");
 el("previewKicker").textContent=d.hero_kicker;el("previewTitle").textContent=d.hero_title;el("previewSubtitle").textContent=d.hero_subtitle;el("previewButton").textContent=d.hero_button_text;el("previewButton").href=d.hero_button_link||"#catalog";
 preview.style.backgroundColor=d.background;preview.style.color=d.text;
 const bg=el("designPreviewBg");bg.style.backgroundImage=d.hero_image? 'linear-gradient(90deg,rgba(0,0,0,.48),rgba(0,0,0,.32)),url("'+d.hero_image.replace(/["\\\\]/g,"")+'")':'linear-gradient(90deg,#0008,#0005),url("https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=1200&q=80")';
}
function fillDesign(d={}){const x={...defaultDesign,...(d||{})};el("designKicker").value=x.hero_kicker;el("designTitle").value=x.hero_title;el("designSubtitle").value=x.hero_subtitle;el("designHeroImage").value=x.hero_image;el("designButtonText").value=x.hero_button_text;el("designButtonLink").value=x.hero_button_link;el("designBg").value=x.background;el("designText").value=x.text;el("designSurface").value=x.surface;el("designMuted").value=x.muted;el("designProductFilter").value=x.product_filter;paintDesignPreview()}
async function loadDesign(){
 message("designMessage","Загружаем настройки…");
 const {data,error}=await db.from("site_settings").select("settings").eq("setting_key","published").maybeSingle();
 if(error){message("designMessage","Не удалось загрузить настройки. Проверьте SQL-миграцию: "+error.message);fillDesign();return}
 fillDesign(data?.settings||{});message("designMessage","Настройки загружены. Изменения вступят в силу после публикации.");
}
async function saveDesign(){
 const d=currentDesign();
 if(d.hero_image){try{const u=new URL(d.hero_image);if(u.protocol!=="https:")throw new Error();}catch{message("designMessage","Ссылка на изображение должна быть корректным HTTPS-адресом.");return}}
 if(d.hero_button_link&&!d.hero_button_link.startsWith("#")&&!/^https:\/\//i.test(d.hero_button_link)){message("designMessage","Ссылка кнопки должна начинаться с # или https://.");return}
 for(const key of ["background","text","surface","muted"]){if(!/^#[0-9a-fA-F]{6}$/.test(d[key])){message("designMessage","Проверьте значения цветов.");return}}
 const btn=el("saveDesignBtn");btn.disabled=true;message("designMessage","Сохраняем и публикуем…");
 try{
  const {error}=await db.from("site_settings").upsert({setting_key:"published",settings:d,updated_by:currentUser.id,updated_at:new Date().toISOString()},{onConflict:"setting_key"});
  if(error)throw error;message("designMessage","Опубликовано. Обновите главную страницу магазина, чтобы увидеть изменения.");
 }catch(err){message("designMessage","Ошибка сохранения: "+(err.message||"не удалось сохранить"))}
 finally{btn.disabled=false}
}
function initDesignEditor(){
 const link=[...document.querySelectorAll(".nav a")].find(a=>a.getAttribute("href")==="#design");
 link?.addEventListener("click",e=>{e.preventDefault();el("design").classList.remove("hidden");el("productEditor").classList.add("hidden");el("design").scrollIntoView({behavior:"smooth"});});
 ["designKicker","designTitle","designSubtitle","designHeroImage","designButtonText","designButtonLink","designBg","designText","designSurface","designMuted","designProductFilter"].forEach(id=>el(id).addEventListener("input",paintDesignPreview));
 el("saveDesignBtn").addEventListener("click",saveDesign);
}

async function init(){
 const cfg=window.CODE52_CONFIG||{};
 if(!window.supabase||!cfg.supabaseUrl||!cfg.supabaseAnonKey){showLogin("Подключите Supabase: заполните supabase-config.js. Сейчас вход недоступен.");return}
 db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
 el("loginForm").addEventListener("submit",async e=>{e.preventDefault();message("loginMessage","Проверяем данные…");const {data,error}=await db.auth.signInWithPassword({email:el("email").value.trim(),password:el("password").value});if(error){message("loginMessage","Не удалось войти: "+error.message);return}try{await verifyAdmin(data.user)}catch(err){showLogin(err.message)}});
 el("logoutBtn").onclick=async()=>{await db.auth.signOut();currentUser=null;showLogin("Вы вышли из панели.")};
 el("newProductBtn").onclick=()=>{resetEditor();el("productEditor").classList.remove("hidden");el("productEditor").scrollIntoView({behavior:"smooth"})};
 el("cancelEditBtn").onclick=resetEditor;el("productForm").addEventListener("submit",saveProduct);
 el("productsBody").addEventListener("click",e=>{const edit=e.target.dataset.edit,del=e.target.dataset.delete;if(edit)editProduct(edit);if(del)deleteProduct(del)});
 el("productSearch").addEventListener("input",renderProducts);
 initDesignEditor();
 const {data:{session}}=await db.auth.getSession();
 if(session){try{await verifyAdmin(session.user)}catch(err){showLogin(err.message)}}
 db.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"){currentUser=null;showLogin() }});
}
init();
