-- institution_seats_active_until_idx and institution_seats_expiry_due_idx are the same index
-- (access_until where status = 'active'). Keep the expiry one; each extra copy slows seat writes.
drop index if exists public.institution_seats_active_until_idx;
