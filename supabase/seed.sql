-- Seed products only; users come from scripts/seed-users.ts
insert into products (name, unit, price_cents, active) values
  ('Oat Milk', '1 L', 499, true),
  ('Sourdough Loaf', '800 g', 650, true),
  ('Free-range Eggs', '12 pack', 725, true),
  ('Bananas', '6 pack', 240, true),
  ('Cold Brew Coffee', '4 x 300 ml', 1199, true),
  ('Greek Yogurt', '750 g', 579, true);
