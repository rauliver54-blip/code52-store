import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://code52.shop",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const allowed = origin === "https://code52.shop" || origin === "https://www.code52.shop";
  const headers = { ...corsHeaders, "Access-Control-Allow-Origin": allowed ? origin : "https://code52.shop" };

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return Response.json({ success: false, error: "METHOD_NOT_ALLOWED" }, { status: 405, headers });
  if (!allowed) return Response.json({ success: false, error: "ORIGIN_NOT_ALLOWED" }, { status: 403, headers });

  try {
    const body = await req.json();
    const name = String(body.customer_name ?? "").trim();
    const phone = String(body.customer_phone ?? "").trim();
    const email = String(body.customer_email ?? "").trim();
    const address = String(body.delivery_address ?? "").trim();
    const method = String(body.delivery_method ?? "manager");
    const comment = String(body.customer_comment ?? "").trim();
    const items = body.items;

    if (name.length < 2 || name.length > 120) throw new Error("Проверьте имя.");
    if (phone.replace(/\\D/g, "").length < 7 || phone.length > 30) throw new Error("Проверьте телефон.");
    if (email.length > 254 || (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))) throw new Error("Проверьте e-mail.");
    if (address.length < 2 || address.length > 500) throw new Error("Укажите город или адрес.");
    if (!["manager", "pickup", "courier", "other"].includes(method)) throw new Error("Неизвестный способ доставки.");
    if (comment.length > 1000 || !Array.isArray(items) || items.length < 1 || items.length > 30) throw new Error("Проверьте состав заказа.");
    for (const item of items) {
      if (!/^[0-9a-f-]{36}$/i.test(String(item.product_id ?? "")) || !/^[0-9a-f-]{36}$/i.test(String(item.variant_id ?? "")) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
        throw new Error("Некорректная позиция заказа.");
      }
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("ORDER_SERVICE_NOT_CONFIGURED");
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.rpc("create_order_secure", {
      p_customer_name: name,
      p_customer_phone: phone,
      p_customer_email: email || null,
      p_delivery_address: address,
      p_delivery_method: method,
      p_customer_comment: comment,
      p_items: items,
    });
    if (error) {
      console.error("create_order_secure failed:", error.message);
      const known = ["PRODUCT_UNAVAILABLE", "VARIANT_UNAVAILABLE", "INSUFFICIENT_STOCK", "INVALID_QUANTITY"];
      const code = known.find((x) => error.message.includes(x));
      return Response.json({ success: false, error: code ?? "Не удалось оформить заказ. Проверьте наличие товара." }, { status: 400, headers });
    }
    return Response.json(data, { status: 200, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "BAD_REQUEST";
    return Response.json({ success: false, error: message }, { status: 400, headers });
  }
});
