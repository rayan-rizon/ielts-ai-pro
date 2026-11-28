-- The institution-aware profile path can provision a learner and takes a row
-- lock. PostgREST must invoke this RPC in a read-write transaction.
alter function public.writing_credit_status(uuid) volatile;
