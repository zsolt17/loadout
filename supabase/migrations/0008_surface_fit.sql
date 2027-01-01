-- Surface and cut of a garment, for the style part of the score. Both are
-- optional: null means not known yet, or for the fit that it does not apply.
alter table garments
  add column surface text check (surface in (
    'smooth', 'knit', 'denim', 'leather', 'suede', 'fleece', 'quilted', 'technical')),
  add column fit     text check (fit in ('slim', 'regular', 'loose'));
