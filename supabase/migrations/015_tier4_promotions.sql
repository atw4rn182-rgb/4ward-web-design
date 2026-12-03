-- Tier 4 setup-fee promotion. One settings row and short checkout holds.
-- The $44 monthly price is not stored here and is not changed.
-- Apply this in the Supabase SQL editor before using the admin controls.
-- Until it is applied, the public offer stays the current $44 month with the $200 setup fee waived.

create table if not exists public.tier4_promotions (
  id smallint primary key default 1 check (id = 1),
  discount_percent integer not null default 100 check (discount_percent between 0 and 100),
  spots_total integer not null default 100 check (spots_total between 0 and 1000),
  spots_redeemed integer not null default 0 check (spots_redeemed >= 0),
  status text not null default 'active' check (status in ('active', 'paused')),
  updated_at timestamptz not null default now()
);

create table if not exists public.tier4_promo_holds (
  id uuid primary key,
  stripe_session_id text,
  status text not null check (status in ('held', 'redeemed', 'released')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create unique index if not exists tier4_promo_holds_session_uidx
  on public.tier4_promo_holds (stripe_session_id)
  where stripe_session_id is not null and stripe_session_id <> '';

insert into public.tier4_promotions (id, discount_percent, spots_total, spots_redeemed, status)
values (1, 100, 100, 0, 'active')
on conflict (id) do nothing;

alter table public.tier4_promotions enable row level security;
alter table public.tier4_promo_holds enable row level security;

create or replace function public.tier4_promo_op(p_action text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  promo public.tier4_promotions%rowtype;
  held_count integer;
  remaining integer;
  setup_cents integer;
  open_offer boolean;
  hold public.tier4_promo_holds%rowtype;
  hold_id uuid;
  locked_setup integer;
begin
  if p_action not in ('state', 'reserve', 'attach', 'redeem', 'release', 'save', 'reset') then
    raise exception 'Unknown promotion action';
  end if;

  update public.tier4_promo_holds
    set status = 'released'
    where status = 'held' and expires_at <= now();

  select * into promo from public.tier4_promotions where id = 1 for update;
  if not found then
    insert into public.tier4_promotions (id) values (1);
    select * into promo from public.tier4_promotions where id = 1 for update;
  end if;

  if p_action = 'save' then
    if (p_payload->>'discountPercent') !~ '^\d+$'
      or (p_payload->>'discountPercent')::int < 0
      or (p_payload->>'discountPercent')::int > 100
      or (p_payload->>'spotsTotal') !~ '^\d+$'
      or (p_payload->>'spotsTotal')::int > 1000
      or (p_payload->>'status') not in ('active', 'paused') then
      raise exception 'Invalid promotion settings';
    end if;
    update public.tier4_promotions
      set discount_percent = (p_payload->>'discountPercent')::int,
          spots_total = (p_payload->>'spotsTotal')::int,
          status = p_payload->>'status',
          updated_at = now()
      where id = 1
      returning * into promo;
  elsif p_action = 'reset' then
    update public.tier4_promo_holds set status = 'released' where status = 'held';
    update public.tier4_promotions
      set spots_redeemed = 0, updated_at = now()
      where id = 1
      returning * into promo;
  elsif p_action = 'reserve' then
    select count(*) into held_count from public.tier4_promo_holds where status = 'held';
    remaining := greatest(promo.spots_total - promo.spots_redeemed - held_count, 0);
    if promo.status = 'active' and remaining > 0 then
      locked_setup := round(20000 * (100 - promo.discount_percent) / 100.0)::int;
      hold_id := (p_payload->>'holdId')::uuid;
      insert into public.tier4_promo_holds (id, status, expires_at)
      values (hold_id, 'held', now() + interval '31 minutes');
    end if;
  elsif p_action = 'attach' then
    update public.tier4_promo_holds
      set stripe_session_id = p_payload->>'sessionId'
      where id = (p_payload->>'holdId')::uuid and status = 'held';
  elsif p_action = 'redeem' then
    select * into hold
      from public.tier4_promo_holds
      where id = nullif(p_payload->>'holdId', '')::uuid
         or (coalesce(p_payload->>'sessionId', '') <> '' and stripe_session_id = p_payload->>'sessionId')
      order by created_at asc
      limit 1
      for update;
    if found and hold.status <> 'redeemed' then
      update public.tier4_promo_holds
        set status = 'redeemed',
            stripe_session_id = coalesce(nullif(p_payload->>'sessionId', ''), stripe_session_id)
        where id = hold.id;
      update public.tier4_promotions
        set spots_redeemed = spots_redeemed + 1, updated_at = now()
        where id = 1
        returning * into promo;
    end if;
  elsif p_action = 'release' then
    update public.tier4_promo_holds
      set status = 'released'
      where status = 'held'
        and (
          id = nullif(p_payload->>'holdId', '')::uuid
          or (coalesce(p_payload->>'sessionId', '') <> '' and stripe_session_id = p_payload->>'sessionId')
        );
  end if;

  if locked_setup is null then
    select count(*) into held_count from public.tier4_promo_holds where status = 'held';
    remaining := greatest(promo.spots_total - promo.spots_redeemed - held_count, 0);
    open_offer := promo.status = 'active' and remaining > 0;
    setup_cents := case
      when open_offer then round(20000 * (100 - promo.discount_percent) / 100.0)::int
      else 20000
    end;
  else
    open_offer := true;
    setup_cents := locked_setup;
  end if;

  return jsonb_build_object(
    'reserved', p_action = 'reserve' and hold_id is not null,
    'holdId', coalesce(hold_id::text, ''),
    'settings', jsonb_build_object(
      'status', promo.status,
      'discountPercent', promo.discount_percent,
      'spotsTotal', promo.spots_total,
      'spotsRedeemed', promo.spots_redeemed
    ),
    'quote', jsonb_build_object(
      'legacy', false,
      'phase', case
        when promo.status <> 'active' then 'paused'
        when remaining > 0 then 'active'
        else 'sold_out'
      end,
      'discountPercent', case when open_offer then promo.discount_percent else 0 end,
      'setupFeeCents', setup_cents,
      'firstPaymentCents', setup_cents + 4400,
      'monthlyCents', 4400,
      'spotsRemaining', remaining,
      'spotsTotal', promo.spots_total,
      'spotsRedeemed', promo.spots_redeemed,
      'spotsHeld', held_count
    )
  );
end;
$$;

revoke all on function public.tier4_promo_op(text, jsonb) from public, anon, authenticated;
grant execute on function public.tier4_promo_op(text, jsonb) to service_role;
