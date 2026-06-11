-- Run this script in your Supabase SQL editor to create the clients table.
create extension if not exists "pgcrypto";

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  phone text not null,
  policy_number text not null unique,
  company text not null check (company in ('LIC', 'Star Health')),
  premium numeric(12,2) not null,
  frequency text not null check (frequency in ('Monthly', 'Quarterly', 'Half-Yearly', 'Yearly')),
  last_paid_date date,
  next_due_date date not null,
  notes text,
  created_at timestamptz not null default now()
);
