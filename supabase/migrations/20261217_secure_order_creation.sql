-- CODE52 secure public order creation. Run once in Supabase SQL Editor.
-- The browser cannot insert orders directly; only the Edge Function's service-role client may call this RPC.
create or replace function public.create_order_secure(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_delivery_address text,
  p_delivery_method text,
  p_customer_comment text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_product_id uuid;
  v_variant_id uuid;
  v_quantity integer;
  v_product record;
  v_variant record;
  v_order_id uuid;
  v_order_number bigint;
  v_subtotal integer := 0;
  v_line_total integer;
  v_count integer := 0;
begin
  if length(trim(coalesce(p_customer_name, ''))) < 2 or length(p_customer_name) > 120 then
    raise exception 'INVALID_CUSTOMER_NAME';
  end if;
  if length(regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g')) < 7
     or length(p_customer_phone) > 30 then
    raise exception 'INVALID_CUSTOMER_PHONE';
  end if;
  if length(trim(coalesce(p_delivery_address, ''))) < 2 or length(p_delivery_address) > 500 then
    raise exception 'INVALID_DELIVERY_ADDRESS';
  end if;
  if p_delivery_method not in ('manager', 'pickup', 'courier', 'other') then
    raise exception 'INVALID_DELIVERY_METHOD';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'INVALID_ITEMS';
  end if;

  insert into public.orders (
    customer_name, customer_phone, customer_email, delivery_address,
    delivery_method, payment_method, status, subtotal_rub,
    delivery_cost_rub, total_rub, customer_comment
  ) values (
    trim(p_customer_name), trim(p_customer_phone),
    nullif(trim(coalesce(p_customer_email, '')), ''),
    trim(p_delivery_address), p_delivery_method, 'to_be_confirmed',
    'new', 0, 0, 0, left(coalesce(p_customer_comment, ''), 1000)
  ) returning id, order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_count := v_count + 1;
    begin
      v_product_id := (v_item->>'product_id')::uuid;
      v_variant_id := (v_item->>'variant_id')::uuid;
      v_quantity := (v_item->>'quantity')::integer;
    exception when others then
      raise exception 'INVALID_ITEM';
    end;
    if v_quantity < 1 or v_quantity > 10 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select id, name, price_rub
      into v_product
      from public.products
      where id = v_product_id and is_active = true;
    if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;

    select id, product_id, size, color, sku, stock_quantity
      into v_variant
      from public.product_variants
      where id = v_variant_id
        and product_id = v_product_id
        and is_active = true
      for update;
    if not found then raise exception 'VARIANT_UNAVAILABLE'; end if;
    if v_variant.stock_quantity < v_quantity then raise exception 'INSUFFICIENT_STOCK'; end if;

    v_line_total := v_product.price_rub * v_quantity;
    v_subtotal := v_subtotal + v_line_total;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name_snapshot,
      sku_snapshot, size_snapshot, color_snapshot,
      unit_price_rub, quantity, line_total_rub
    ) values (
      v_order_id, v_product_id, v_variant_id, v_product.name,
      v_variant.sku, v_variant.size, v_variant.color,
      v_product.price_rub, v_quantity, v_line_total
    );

    update public.product_variants
      set stock_quantity = stock_quantity - v_quantity
      where id = v_variant_id;
  end loop;

  update public.orders
    set subtotal_rub = v_subtotal,
        total_rub = v_subtotal
    where id = v_order_id;

  return jsonb_build_object(
    'success', true,
    'order_number', v_order_number,
    'total_rub', v_subtotal
  );
end;
$$;

revoke all on function public.create_order_secure(text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order_secure(text, text, text, text, text, text, jsonb) to service_role;
