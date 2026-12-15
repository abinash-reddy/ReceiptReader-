-- ReceiptRadar AI: Personal Purchase Protection Agent
-- Initial Supabase Schema, Row Level Security (RLS), and Private Storage

create extension if not exists "pgcrypto";

-- 1. purchases
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  store_name text,
  product_name text,
  category text not null default 'other' check (category in ('electronics', 'apparel', 'home', 'office', 'other')),
  purchase_date date,
  purchase_price numeric(12, 2),
  currency text,
  receipt_number text,
  order_id text,
  payment_method text,
  confidence jsonb not null default '{}'::jsonb,
  missing_fields text[] not null default '{}',
  extraction_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_purchases_user_id on public.purchases(user_id);
create index if not exists idx_purchases_created_at on public.purchases(created_at desc);

-- 2. receipts (metadata pointing to private Supabase Storage object)
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  created_at timestamptz not null default now()
);

create index if not exists idx_receipts_user_id on public.receipts(user_id);
create index if not exists idx_receipts_purchase_id on public.receipts(purchase_id);

-- 3. warranty_records
create table if not exists public.warranty_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purchase_id uuid not null unique references public.purchases(id) on delete cascade,
  warranty_duration text,
  warranty_duration_months numeric(6, 2),
  warranty_start_rule text check (warranty_start_rule in ('purchase_date', 'delivery_date', 'registration_date', 'unknown')),
  warranty_start_date date,
  warranty_terms text,
  warranty_expiry_date date,
  is_estimate boolean not null default false,
  status text not null default 'Information Missing' check (status in ('Active', 'Expiring Soon', 'Expired', 'Information Missing')),
  explanation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_warranty_user_id on public.warranty_records(user_id);
create index if not exists idx_warranty_expiry_date on public.warranty_records(warranty_expiry_date);

-- 4. return_records
create table if not exists public.return_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purchase_id uuid not null unique references public.purchases(id) on delete cascade,
  return_policy_text text,
  return_period_days integer,
  return_start_rule text check (return_start_rule in ('purchase_date', 'delivery_date', 'unknown')),
  return_deadline_date date,
  is_estimate boolean not null default false,
  status text not null default 'Information Missing' check (status in ('Active', 'Expiring Soon', 'Expired', 'Information Missing')),
  explanation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_return_user_id on public.return_records(user_id);
create index if not exists idx_return_deadline_date on public.return_records(return_deadline_date);

-- 5. notification_logs
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  record_type text not null check (record_type in ('return', 'warranty')),
  record_id uuid not null,
  reminder_window text not null, -- e.g. '7_days', '1_day', '30_days'
  recipient_email text not null,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  provider_message_id text,
  error_message text,
  sent_at timestamptz not null default now(),
  unique (record_type, record_id, reminder_window)
);

create index if not exists idx_notification_logs_user_id on public.notification_logs(user_id);

-- Enable Row Level Security on all tables
alter table public.purchases enable row level security;
alter table public.receipts enable row level security;
alter table public.warranty_records enable row level security;
alter table public.return_records enable row level security;
alter table public.notification_logs enable row level security;

-- RLS Policies: Users can only access their own records
create policy "Users manage own purchases"
  on public.purchases for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own receipts"
  on public.receipts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own warranty_records"
  on public.warranty_records for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own return_records"
  on public.return_records for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users read own notification_logs"
  on public.notification_logs for select
  using (auth.uid() = user_id);

-- Private Storage Bucket for Receipt Files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

-- Storage RLS: Users can only read/write/delete files inside their own "<user_id>/" folder
create policy "Users upload own receipt files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users read own receipt files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users delete own receipt files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
