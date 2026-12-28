#!/bin/sh
# Joins the migration files into one file, so a new Supabase project needs a single paste.
{ echo "-- Made by scripts/join-sql.sh from supabase/migrations. Run it ONCE in a new Supabase project."; echo "begin;"; cat supabase/migrations/*.sql; echo "commit;"; } > supabase/setup-all.sql
