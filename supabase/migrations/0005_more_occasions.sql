-- More occasions for outfits. The old three stay valid.
alter table outfits drop constraint outfits_occasion_check;
alter table outfits add constraint outfits_occasion_check check (occasion in (
  'casual', 'office', 'meeting', 'date', 'evening', 'formal', 'wedding', 'workout', 'travel', 'festival', 'beach', 'outdoor'));
