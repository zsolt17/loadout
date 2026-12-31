-- A T-shirt gets its own slot, so it can be worn under a shirt.
alter table outfits add column base_id uuid;
alter table outfits
  add foreign key (base_id, user_id) references garments (id, user_id) on delete set null (base_id);

-- Until now a T-shirt sat in the slot that is for shirts only from here on.
update outfits o
set base_id = o.top_id, top_id = null
from garments g
where g.id = o.top_id and g.category = 'tshirt';
