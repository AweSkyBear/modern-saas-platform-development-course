-- This one is wrong on purpose. Run `npm run check` and fix it (exercise 1).
alter table monitors rename column url to target_url;
create index monitors_display_name on monitors (display_name);
alter table monitors add column region text not null;
