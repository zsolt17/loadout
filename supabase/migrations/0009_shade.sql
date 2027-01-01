-- How dark a garment is within its colour, for clashes and tonal outfits in the
-- score. Optional: null means not known yet.
alter table garments
  add column shade text check (shade in ('dark', 'medium', 'light'));
