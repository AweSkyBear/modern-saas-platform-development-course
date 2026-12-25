-- Expand: the old version ignores this column, the new version writes both.
alter table monitors add column display_name text;
