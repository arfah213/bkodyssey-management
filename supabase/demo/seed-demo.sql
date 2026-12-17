-- Bkodyssey DEMO DATA. Paste all of it into the Supabase SQL Editor and run it once.
-- Adds 40 clients and 80 projects, all marked "(demo)". Remove them with delete-demo.sql.
-- One transaction: if anything fails, nothing is added. No existing row is changed.

begin;

do $demo$
declare
  owner uuid;
  users int;
  today date := public.local_today();
begin
  select count(*) into users from auth.users;
  if users <> 1 then
    raise exception 'Expected exactly one user under Authentication, found %. Nothing was changed.', users;
  end if;
  select id into owner from auth.users;

  if exists (select 1 from public.clients where id::text like 'dededede-%') then
    raise exception 'Demo data is already there. Run delete-demo.sql first if you want to add it again.';
  end if;

  insert into public.packages (id, owner_id, name, description, ad_count, price)
  select v.id::uuid, owner, v.name, v.description, v.ad_count, v.price
  from (values
      ('dededede-0000-4000-8002-000000000001', 'Starter, 2 reels (demo)', 'Two short reels for Instagram', 2, 40000),
      ('dededede-0000-4000-8002-000000000002', 'Growth, 5 reels (demo)', 'Five reels over one month', 5, 95000),
      ('dededede-0000-4000-8002-000000000003', 'TV commercial (demo)', 'One 30 second spot with a day of shooting', 1, 180000)
  ) v(id, name, description, ad_count, price);

  insert into public.clients (id, owner_id, name, business_name, phone, city, notes, created_at, updated_at)
  select v.id::uuid, owner, v.name, v.business, v.phone, v.city, 'Demo data', ((today + v.created)::timestamp + interval '10 hours') at time zone 'Asia/Karachi', ((today + v.updated)::timestamp + interval '10 hours') at time zone 'Asia/Karachi'
  from (values
      ('dededede-0000-4000-8000-000000000001', 'Ayesha Khan (demo)', 'Khan Foods', '0300 0000 001', 'Lahore', -177, -177),
      ('dededede-0000-4000-8000-000000000002', 'Bilal Ahmed (demo)', 'Ahmed Motors', '0300 0000 002', 'Karachi', -176, -176),
      ('dededede-0000-4000-8000-000000000003', 'Sana Malik (demo)', 'Malik Textiles', '0300 0000 003', 'Faisalabad', -175, -175),
      ('dededede-0000-4000-8000-000000000004', 'Usman Sheikh (demo)', 'Sheikh Bakers & Sweets', '0300 0000 004', 'Lahore', -174, -174),
      ('dededede-0000-4000-8000-000000000005', 'Hira Qureshi (demo)', 'Qureshi Cosmetics', '0300 0000 005', 'Islamabad', -58, -58),
      ('dededede-0000-4000-8000-000000000006', 'Omar Butt (demo)', 'Butt Karahi House', '0300 0000 006', 'Lahore', -57, -57),
      ('dededede-0000-4000-8000-000000000007', 'Zainab Raza (demo)', 'Raza Boutique', '0300 0000 007', 'Karachi', -56, -56),
      ('dededede-0000-4000-8000-000000000008', 'Hamza Iqbal (demo)', 'Iqbal Electronics', '0300 0000 008', 'Multan', -55, -55),
      ('dededede-0000-4000-8000-000000000009', 'Maryam Siddiqui (demo)', 'Siddiqui Dental Clinic', '0300 0000 009', 'Karachi', -54, -54),
      ('dededede-0000-4000-8000-000000000010', 'Fahad Chaudhry (demo)', 'Chaudhry Estates', '0300 0000 010', 'Islamabad', -58, -58),
      ('dededede-0000-4000-8000-000000000011', 'Noor Fatima (demo)', 'Noor Bridal Studio', '0300 0000 011', 'Lahore', -57, -57),
      ('dededede-0000-4000-8000-000000000012', 'Danish Ali (demo)', 'Ali Furniture House', '0300 0000 012', 'Gujranwala', -88, -88),
      ('dededede-0000-4000-8000-000000000013', 'Iqra Javed (demo)', 'Javed Pharmacy', '0300 0000 013', 'Rawalpindi', -87, -87),
      ('dededede-0000-4000-8000-000000000014', 'Saad Mehmood (demo)', 'Mehmood Autos', '0300 0000 014', 'Sialkot', -86, -86),
      ('dededede-0000-4000-8000-000000000015', 'Mahnoor Tariq (demo)', 'Tariq Jewellers', '0300 0000 015', 'Lahore', -85, -85),
      ('dededede-0000-4000-8000-000000000016', 'Asad Nawaz (demo)', 'Nawaz Rice Mills', '0300 0000 016', 'Sheikhupura', -84, -84),
      ('dededede-0000-4000-8000-000000000017', 'Rabia Aslam (demo)', 'Aslam School System', '0300 0000 017', 'Faisalabad', -118, -118),
      ('dededede-0000-4000-8000-000000000018', 'Kashif Hussain (demo)', 'Hussain Travels', '0300 0000 018', 'Peshawar', -117, -117),
      ('dededede-0000-4000-8000-000000000019', 'Mehwish Anwar (demo)', 'Anwar Salon & Spa', '0300 0000 019', 'Karachi', -116, -116),
      ('dededede-0000-4000-8000-000000000020', 'Junaid Akram (demo)', 'Akram Steel Works', '0300 0000 020', 'Gujrat', -115, -115),
      ('dededede-0000-4000-8000-000000000021', 'Sidra Yousaf (demo)', 'Yousaf Home Decor', '0300 0000 021', 'Islamabad', -114, -114),
      ('dededede-0000-4000-8000-000000000022', 'Waqas Latif (demo)', 'Latif Dairy', '0300 0000 022', 'Sargodha', -118, -118),
      ('dededede-0000-4000-8000-000000000023', 'Amna Farooq (demo)', 'Farooq Fabrics', '0300 0000 023', 'Lahore', -148, -148),
      ('dededede-0000-4000-8000-000000000024', 'Shahzaib Mirza (demo)', 'Mirza Mobile Zone', '0300 0000 024', 'Karachi', -147, -147),
      ('dededede-0000-4000-8000-000000000025', 'Nimra Saleem (demo)', 'Saleem Kids Wear', '0300 0000 025', 'Multan', -146, -146),
      ('dededede-0000-4000-8000-000000000026', 'Adnan Riaz (demo)', 'Riaz Construction', '0300 0000 026', 'Rawalpindi', -178, -178),
      ('dededede-0000-4000-8000-000000000027', 'Hina Pervez (demo)', 'Pervez Catering', '0300 0000 027', 'Lahore', -109, -109),
      ('dededede-0000-4000-8000-000000000028', 'Talha Zafar (demo)', 'Zafar Fitness Club', '0300 0000 028', 'Karachi', -83, -83),
      ('dededede-0000-4000-8000-000000000029', 'Komal Shahid (demo)', 'Shahid Optics', '0300 0000 029', 'Hyderabad', -112, -112),
      ('dededede-0000-4000-8000-000000000030', 'Imran Gul (demo)', 'Gul Dry Fruits', '0300 0000 030', 'Quetta', -141, -141),
      ('dededede-0000-4000-8000-000000000031', 'Faiza Nadeem (demo)', 'Nadeem Shoes', '0300 0000 031', 'Sialkot', -170, -170),
      ('dededede-0000-4000-8000-000000000032', 'Yasir Abbas (demo)', 'Abbas Solar Solutions', '0300 0000 032', 'Bahawalpur', -19, -19),
      ('dededede-0000-4000-8000-000000000033', 'Anum Rafiq (demo)', 'Rafiq Sweets', '0300 0000 033', 'Lahore', -48, -48),
      ('dededede-0000-4000-8000-000000000034', 'Salman Haider (demo)', 'Haider Marquee', '0300 0000 034', 'Faisalabad', -17, -17),
      ('dededede-0000-4000-8000-000000000035', 'Kiran Bashir (demo)', 'Bashir Herbals', '0300 0000 035', 'Karachi', -41, -41),
      ('dededede-0000-4000-8000-000000000036', 'Owais Qadir (demo)', 'Qadir Paints', '0300 0000 036', 'Lahore', -27, -27),
      ('dededede-0000-4000-8000-000000000037', 'Mariam Sohail (demo)', 'Sohail Lawn Collection', '0300 0000 037', 'Karachi', -16, -16),
      ('dededede-0000-4000-8000-000000000038', 'Zubair Khalid (demo)', 'Khalid Tyres', '0300 0000 038', 'Multan', -51, -51),
      ('dededede-0000-4000-8000-000000000039', 'Areeba Naseem (demo)', 'Naseem Florist', '0300 0000 039', 'Islamabad', -64, -64),
      ('dededede-0000-4000-8000-000000000040', 'Rizwan Shabbir (demo)', 'Shabbir Water Filters', '0300 0000 040', 'Lahore', -25, -25)
  ) v(id, name, business, phone, city, created, updated);

  insert into public.projects (
    id, owner_id, client_id, title, stage, package_id, requirement, ad_types, platforms,
    ads_uniform, ad_count, ad_duration_sec, ad_unit_price, total_price, discount, ads_delivered, refusal_reason, refused_on,
    inquiry_on, deal_locked_on, delivery_due_on, delivered_on, follow_up_on, shoot_on,
    product_status, product_expected_on, product_received_on, notes, created_at, updated_at)
  select
    v.id::uuid, owner, v.client::uuid, v.title, v.stage::public.project_stage, v.package::uuid, v.requirement, v.types::text[], v.platforms::text[],
    v.uniform, v.ad_count::int, v.duration::int, v.unit::numeric, v.total::numeric, coalesce(v.discount::numeric, 0), v.delivered_count, v.reason, today + v.refused::int,
    today + v.inquiry, today + v.locked::int, today + v.due::int, today + v.delivered::int, today + v.follow::int, today + v.shoot::int,
    v.product::public.product_status, today + v.expected::int, today + v.received::int, v.notes, ((today + v.inquiry)::timestamp + interval '10 hours') at time zone 'Asia/Karachi', ((today + v.changed)::timestamp + interval '10 hours') at time zone 'Asia/Karachi'
  from (values
      ('dededede-0000-4000-8001-000000000001', 'dededede-0000-4000-8000-000000000001', 'Eid campaign', 'completed', null, 'Short reels showing the new range with the offer price on screen.', '{Reel}', '{Instagram}', true, 1, 15, 12000, 12000, null, 1, null, null, -27, -21, -11, -8, null, null, 'not_needed', null, null, null, -8),
      ('dededede-0000-4000-8001-000000000002', 'dededede-0000-4000-8000-000000000002', 'Summer offer', 'completed', null, 'One clean product video for Facebook and Instagram.', '{Reel,Story}', '{Instagram,TikTok}', true, 2, 30, 18000, 36000, null, 2, null, null, -26, -20, -10, -11, null, null, 'not_needed', null, null, null, -11),
      ('dededede-0000-4000-8001-000000000003', 'dededede-0000-4000-8000-000000000003', 'Grand opening', 'completed', 'dededede-0000-4000-8002-000000000001', 'Reels for the sale week, in Urdu with English captions.', '{Post}', '{Facebook}', true, 2, 45, null, 40000, null, 2, null, null, -25, -19, -9, -9, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000004', 'dededede-0000-4000-8000-000000000004', 'Winter collection', 'completed', null, 'A story series introducing the team and the shop.', '{YouTube}', '{YouTube}', true, 4, 60, 25000, 100000, null, 4, null, null, -24, -18, -8, -9, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000005', 'dededede-0000-4000-8000-000000000005', 'Ramzan special', 'completed', null, 'A television spot for the season, with a voice over.', '{Reel}', '{Instagram}', false, null, null, null, null, null, 0, null, null, -57, -51, -41, -38, null, null, 'not_needed', null, null, null, -38),
      ('dededede-0000-4000-8001-000000000006', 'dededede-0000-4000-8000-000000000006', 'Wedding season', 'completed', null, 'Short reels showing the new range with the offer price on screen.', '{Reel,Story}', '{Instagram,TikTok}', true, 2, 30, 18000, 36000, null, 2, null, null, -56, -50, -40, -41, null, null, 'not_needed', null, null, null, -41),
      ('dededede-0000-4000-8001-000000000007', 'dededede-0000-4000-8000-000000000007', 'New branch launch', 'completed', 'dededede-0000-4000-8002-000000000002', 'One clean product video for Facebook and Instagram.', '{Post}', '{Facebook}', true, 5, 45, null, 95000, null, 5, null, null, -55, -49, -39, -39, null, null, 'not_needed', null, null, null, -39),
      ('dededede-0000-4000-8001-000000000008', 'dededede-0000-4000-8000-000000000008', 'Anniversary sale', 'completed', null, 'Reels for the sale week, in Urdu with English captions.', '{YouTube}', '{YouTube}', true, 4, 60, 25000, 100000, null, 4, null, null, -54, -48, -38, -39, null, null, 'not_needed', null, null, null, -39),
      ('dededede-0000-4000-8001-000000000009', 'dededede-0000-4000-8000-000000000009', 'Back to school', 'completed', null, 'A story series introducing the team and the shop.', '{Reel}', '{Instagram}', true, 1, 15, 12000, 12000, null, 1, null, null, -53, -47, -41, -38, null, null, 'not_needed', null, null, null, -38),
      ('dededede-0000-4000-8001-000000000010', 'dededede-0000-4000-8000-000000000010', 'Independence Day', 'completed', 'dededede-0000-4000-8002-000000000001', 'A television spot for the season, with a voice over.', '{Reel,Story}', '{Instagram,TikTok}', true, 2, 30, null, 40000, null, 2, null, null, -57, -51, -40, -41, null, null, 'not_needed', null, null, null, -41),
      ('dededede-0000-4000-8001-000000000011', 'dededede-0000-4000-8000-000000000011', 'Eid campaign', 'completed', null, 'Short reels showing the new range with the offer price on screen.', '{Post}', '{Facebook}', true, 3, 45, 20000, 60000, null, 3, null, null, -56, -50, -39, -39, null, null, 'not_needed', null, null, null, -39),
      ('dededede-0000-4000-8001-000000000012', 'dededede-0000-4000-8000-000000000012', 'Summer offer', 'completed', null, 'One clean product video for Facebook and Instagram.', '{YouTube}', '{YouTube}', true, 4, 60, 25000, 100000, null, 4, null, null, -87, -81, -71, -72, null, null, 'not_needed', null, null, null, -72),
      ('dededede-0000-4000-8001-000000000013', 'dededede-0000-4000-8000-000000000013', 'Grand opening', 'completed', null, 'Reels for the sale week, in Urdu with English captions.', '{Reel}', '{Instagram}', true, 1, 15, 12000, 12000, null, 1, null, null, -86, -80, -70, -67, null, null, 'not_needed', null, null, null, -67),
      ('dededede-0000-4000-8001-000000000014', 'dededede-0000-4000-8000-000000000014', 'Winter collection', 'completed', null, 'A story series introducing the team and the shop.', '{Reel,Story}', '{Instagram,TikTok}', false, null, null, null, null, null, 0, null, null, -85, -79, -69, -70, null, null, 'not_needed', null, null, null, -70),
      ('dededede-0000-4000-8001-000000000015', 'dededede-0000-4000-8000-000000000015', 'Ramzan special', 'completed', null, 'A television spot for the season, with a voice over.', '{Post}', '{Facebook}', true, 3, 45, 20000, 60000, null, 3, null, null, -84, -78, -68, -68, null, null, 'not_needed', null, null, null, -68),
      ('dededede-0000-4000-8001-000000000016', 'dededede-0000-4000-8000-000000000016', 'Wedding season', 'completed', null, 'Short reels showing the new range with the offer price on screen.', '{YouTube}', '{YouTube}', true, 4, 60, 25000, 100000, null, 4, null, null, -83, -77, -71, -72, null, null, 'not_needed', null, null, null, -72),
      ('dededede-0000-4000-8001-000000000017', 'dededede-0000-4000-8000-000000000017', 'New branch launch first run', 'completed', null, 'One clean product video for Facebook and Instagram.', '{Reel}', '{Instagram}', true, 1, 15, 12000, 12000, null, 1, null, null, -117, -111, -101, -98, null, null, 'not_needed', null, null, null, -98),
      ('dededede-0000-4000-8001-000000000018', 'dededede-0000-4000-8000-000000000018', 'Anniversary sale first run', 'completed', null, 'Reels for the sale week, in Urdu with English captions.', '{Reel,Story}', '{Instagram,TikTok}', true, 2, 30, 18000, 36000, null, 2, null, null, -116, -110, -100, -101, null, null, 'not_needed', null, null, null, -101),
      ('dededede-0000-4000-8001-000000000019', 'dededede-0000-4000-8000-000000000019', 'Back to school first run', 'completed', null, 'A story series introducing the team and the shop.', '{Post}', '{Facebook}', true, 3, 45, 20000, 60000, null, 3, null, null, -115, -109, -99, -99, null, null, 'not_needed', null, null, null, -99),
      ('dededede-0000-4000-8001-000000000020', 'dededede-0000-4000-8000-000000000020', 'Independence Day first run', 'completed', null, 'A television spot for the season, with a voice over.', '{YouTube}', '{YouTube}', true, 4, 60, 25000, 100000, null, 4, null, null, -114, -108, -98, -99, null, null, 'not_needed', null, null, null, -99),
      ('dededede-0000-4000-8001-000000000021', 'dededede-0000-4000-8000-000000000021', 'Eid campaign first run', 'completed', null, 'Short reels showing the new range with the offer price on screen.', '{Reel}', '{Instagram}', false, null, null, null, null, null, 0, null, null, -113, -107, -101, -98, null, null, 'not_needed', null, null, null, -98),
      ('dededede-0000-4000-8001-000000000022', 'dededede-0000-4000-8000-000000000022', 'Summer offer first run', 'completed', null, 'One clean product video for Facebook and Instagram.', '{Reel,Story}', '{Instagram,TikTok}', true, 2, 30, 18000, 36000, null, 2, null, null, -117, -111, -100, -101, null, null, 'not_needed', null, null, null, -101),
      ('dededede-0000-4000-8001-000000000023', 'dededede-0000-4000-8000-000000000023', 'Grand opening first run', 'completed', null, 'Reels for the sale week, in Urdu with English captions.', '{Post}', '{Facebook}', true, 3, 45, 20000, 60000, null, 3, null, null, -147, -141, -131, -131, null, null, 'not_needed', null, null, null, -131),
      ('dededede-0000-4000-8001-000000000024', 'dededede-0000-4000-8000-000000000024', 'Winter collection first run', 'completed', null, 'A story series introducing the team and the shop.', '{YouTube}', '{YouTube}', true, 4, 60, 25000, 100000, null, 4, null, null, -146, -140, -130, -131, null, null, 'not_needed', null, null, null, -131),
      ('dededede-0000-4000-8001-000000000025', 'dededede-0000-4000-8000-000000000025', 'Ramzan special first run', 'completed', null, 'A television spot for the season, with a voice over.', '{Reel}', '{Instagram}', false, null, null, null, null, null, 0, null, null, -145, -139, -129, -126, null, null, 'not_needed', null, null, null, -126),
      ('dededede-0000-4000-8001-000000000026', 'dededede-0000-4000-8000-000000000026', 'Wedding season first run', 'completed', null, 'Short reels showing the new range with the offer price on screen.', '{Reel,Story}', '{Instagram,TikTok}', true, 2, 30, 18000, 36000, null, 2, null, null, -177, -171, -161, -162, null, null, 'not_needed', null, null, null, -162),
      ('dededede-0000-4000-8001-000000000027', 'dededede-0000-4000-8000-000000000001', 'New branch launch first run', 'completed', null, 'One clean product video for Facebook and Instagram.', '{Post}', '{Facebook}', true, 3, 45, 20000, 60000, null, 3, null, null, -176, -170, -160, -160, null, null, 'not_needed', null, null, null, -160),
      ('dededede-0000-4000-8001-000000000028', 'dededede-0000-4000-8000-000000000002', 'Anniversary sale first run', 'completed', null, 'Reels for the sale week, in Urdu with English captions.', '{YouTube}', '{YouTube}', true, 4, 60, 25000, 100000, null, 4, null, null, -175, -169, -159, -160, null, null, 'not_needed', null, null, null, -160),
      ('dededede-0000-4000-8001-000000000029', 'dededede-0000-4000-8000-000000000003', 'Back to school first run', 'completed', null, 'A story series introducing the team and the shop.', '{Reel}', '{Instagram}', true, 1, 15, 12000, 12000, null, 1, null, null, -174, -168, -158, -155, null, null, 'not_needed', null, null, null, -155),
      ('dededede-0000-4000-8001-000000000030', 'dededede-0000-4000-8000-000000000004', 'Independence Day first run', 'completed', null, 'A television spot for the season, with a voice over.', '{Reel,Story}', '{Instagram,TikTok}', true, 2, 30, 18000, 36000, null, 2, null, null, -173, -167, -161, -162, null, null, 'not_needed', null, null, null, -162),
      ('dededede-0000-4000-8001-000000000031', 'dededede-0000-4000-8000-000000000040', 'Winter collection', 'refused', null, 'Short reels showing the new range with the offer price on screen.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'Budget moved to next quarter', -16, -24, null, null, null, null, null, 'not_needed', null, null, null, -16),
      ('dededede-0000-4000-8001-000000000032', 'dededede-0000-4000-8000-000000000027', 'Ramzan special', 'refused', null, 'One clean product video for Facebook and Instagram.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'Went with another studio', -45, -53, null, null, null, null, null, 'not_needed', null, null, null, -45),
      ('dededede-0000-4000-8001-000000000033', 'dededede-0000-4000-8000-000000000028', 'Wedding season', 'refused', null, 'Reels for the sale week, in Urdu with English captions.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'Price was too high', -74, -82, null, null, null, null, null, 'not_needed', null, null, null, -74),
      ('dededede-0000-4000-8001-000000000034', 'dededede-0000-4000-8000-000000000029', 'New branch launch', 'refused', null, 'A story series introducing the team and the shop.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'Owner postponed the launch', -103, -111, null, null, null, null, null, 'not_needed', null, null, null, -103),
      ('dededede-0000-4000-8001-000000000035', 'dededede-0000-4000-8000-000000000030', 'Anniversary sale', 'refused', null, 'A television spot for the season, with a voice over.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'No reply after the script', -132, -140, null, null, null, null, null, 'not_needed', null, null, null, -132),
      ('dededede-0000-4000-8001-000000000036', 'dededede-0000-4000-8000-000000000031', 'Back to school', 'refused', null, 'Short reels showing the new range with the offer price on screen.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'Wanted it in two days', -161, -169, null, null, null, null, null, 'not_needed', null, null, null, -161),
      ('dededede-0000-4000-8001-000000000037', 'dededede-0000-4000-8000-000000000032', 'Independence Day', 'refused', null, 'One clean product video for Facebook and Instagram.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'Partner did not agree', -10, -18, null, null, null, null, null, 'not_needed', null, null, null, -10),
      ('dededede-0000-4000-8001-000000000038', 'dededede-0000-4000-8000-000000000033', 'Eid campaign', 'refused', null, 'Reels for the sale week, in Urdu with English captions.', '{Reel}', '{Instagram}', true, 3, 30, 15000, 45000, null, 0, 'Doing it in house', -39, -47, null, null, null, null, null, 'not_needed', null, null, null, -39),
      ('dededede-0000-4000-8001-000000000039', 'dededede-0000-4000-8000-000000000027', 'Wedding season', 'cancelled', null, 'Short reels showing the new range with the offer price on screen.', '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -108, -104, -80, null, null, null, 'not_needed', null, null, 'Cancelled by the client before the shoot.', -104),
      ('dededede-0000-4000-8001-000000000040', 'dededede-0000-4000-8000-000000000028', 'New branch launch', 'cancelled', null, 'One clean product video for Facebook and Instagram.', '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -63, -59, -35, null, null, null, 'not_needed', null, null, 'Cancelled by the client before the shoot.', -59),
      ('dededede-0000-4000-8001-000000000041', 'dededede-0000-4000-8000-000000000029', 'Anniversary sale', 'cancelled', null, 'Reels for the sale week, in Urdu with English captions.', '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -17, -13, 11, null, null, null, 'not_needed', null, null, 'Cancelled by the client before the shoot.', -13),
      ('dededede-0000-4000-8001-000000000042', 'dededede-0000-4000-8000-000000000030', 'Delivery: overdue', 'in_production', null, null, '{Reel}', '{Instagram}', true, 3, 30, 18000, 54000, null, 1, null, null, -16, -9, -3, null, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000043', 'dededede-0000-4000-8000-000000000031', 'Delivery: today', 'accepted', null, null, '{Reel}', '{Instagram}', true, 2, 30, 25000, 50000, null, 0, null, null, -16, -9, 0, null, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000044', 'dededede-0000-4000-8000-000000000032', 'Delivery: tomorrow', 'in_production', null, null, '{Reel,Story}', '{Instagram}', false, null, null, null, null, null, 0, null, null, -16, -9, 1, null, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000045', 'dededede-0000-4000-8000-000000000033', 'Delivery: this week', 'accepted', 'dededede-0000-4000-8002-000000000001', null, '{Reel}', '{Instagram}', true, 2, 30, null, 40000, null, 0, null, null, -16, -9, 4, null, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000046', 'dededede-0000-4000-8000-000000000034', 'Delivery: later', 'accepted', 'dededede-0000-4000-8002-000000000002', null, '{Reel}', '{Instagram}', true, 5, 30, null, 95000, 10000, 0, null, null, -16, -9, 20, null, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000047', 'dededede-0000-4000-8000-000000000035', 'Payment: completed, unpaid', 'completed', null, null, '{Reel}', '{Instagram}', true, 2, 30, 22000, 44000, null, 2, null, null, -40, -33, -12, -12, null, null, 'not_needed', null, null, null, -12),
      ('dededede-0000-4000-8001-000000000048', 'dededede-0000-4000-8000-000000000036', 'Payment: balance overdue', 'delivered', 'dededede-0000-4000-8002-000000000003', null, '{TV}', '{TV}', true, 1, 30, null, 180000, null, 1, null, null, -26, -20, -4, -4, null, null, 'not_needed', null, null, null, -4),
      ('dededede-0000-4000-8001-000000000049', 'dededede-0000-4000-8000-000000000037', 'Payment: due today', 'delivered', null, null, '{Reel}', '{Instagram}', false, null, null, null, null, null, 0, null, null, -15, -10, 0, 0, null, null, 'not_needed', null, null, null, 0),
      ('dededede-0000-4000-8001-000000000050', 'dededede-0000-4000-8000-000000000001', 'Product: overdue', 'accepted', null, 'The client is sending the product to the studio.', '{Reel}', '{Instagram}', true, 2, 30, 15000, 30000, null, 0, null, null, -16, -9, null, null, null, null, 'awaiting', -2, null, null, -9),
      ('dededede-0000-4000-8001-000000000051', 'dededede-0000-4000-8000-000000000002', 'Product: today', 'accepted', null, 'The client is sending the product to the studio.', '{Reel}', '{Instagram}', true, 2, 30, 15000, 30000, null, 0, null, null, -16, -9, null, null, null, null, 'awaiting', 0, null, null, -9),
      ('dededede-0000-4000-8001-000000000052', 'dededede-0000-4000-8000-000000000003', 'Product: tomorrow', 'accepted', null, 'The client is sending the product to the studio.', '{Reel}', '{Instagram}', true, 2, 30, 15000, 30000, null, 0, null, null, -16, -9, null, null, null, null, 'awaiting', 1, null, null, -9),
      ('dededede-0000-4000-8001-000000000053', 'dededede-0000-4000-8000-000000000004', 'Product: this week', 'accepted', null, 'The client is sending the product to the studio.', '{Reel}', '{Instagram}', true, 2, 30, 15000, 30000, null, 0, null, null, -16, -9, null, null, null, null, 'awaiting', 3, null, null, -9),
      ('dededede-0000-4000-8001-000000000054', 'dededede-0000-4000-8000-000000000005', 'Product: later', 'accepted', null, 'The client is sending the product to the studio.', '{Reel}', '{Instagram}', true, 2, 30, 15000, 30000, null, 0, null, null, -16, -9, null, null, null, null, 'awaiting', 12, null, null, -9),
      ('dededede-0000-4000-8001-000000000055', 'dededede-0000-4000-8000-000000000006', 'Follow-up: overdue', 'script_sent', null, null, '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -16, null, null, null, null, null, 'not_needed', null, null, null, -16),
      ('dededede-0000-4000-8001-000000000056', 'dededede-0000-4000-8000-000000000007', 'Follow-up: today', 'negotiating', null, null, '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -12, null, null, null, 0, null, 'not_needed', null, null, null, -12),
      ('dededede-0000-4000-8001-000000000057', 'dededede-0000-4000-8000-000000000008', 'Follow-up: tomorrow', 'script_sent', null, null, '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -9, null, null, null, 1, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000058', 'dededede-0000-4000-8000-000000000009', 'Follow-up: this week', 'negotiating', null, null, '{Reel,Post}', '{Instagram}', false, null, null, null, null, null, 0, null, null, -11, null, null, null, 5, null, 'not_needed', null, null, null, -11),
      ('dededede-0000-4000-8001-000000000059', 'dededede-0000-4000-8000-000000000010', 'Follow-up: later', 'script_sent', null, null, '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -6, null, null, null, 15, null, 'not_needed', null, null, null, -6),
      ('dededede-0000-4000-8001-000000000060', 'dededede-0000-4000-8000-000000000011', 'Follow-up: no date set', 'script_sent', null, null, '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 0, null, null, -5, null, null, null, null, null, 'not_needed', null, null, null, -5),
      ('dededede-0000-4000-8001-000000000061', 'dededede-0000-4000-8000-000000000012', 'Revisions: overdue', 'revisions', null, null, '{Reel}', '{Instagram}', true, 2, 30, 20000, 40000, null, 2, null, null, -30, -24, -9, -9, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000062', 'dededede-0000-4000-8000-000000000013', 'Revisions: today', 'revisions', null, null, '{Reel}', '{Instagram}', false, null, null, null, null, null, 0, null, null, -30, -24, -9, -9, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000063', 'dededede-0000-4000-8000-000000000014', 'Revisions: tomorrow', 'revisions', null, null, '{Reel}', '{Instagram}', true, 3, 30, 16000, 48000, null, 3, null, null, -30, -24, -9, -9, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000064', 'dededede-0000-4000-8000-000000000015', 'Revisions: several open', 'revisions', null, null, '{Reel}', '{Instagram}', true, 4, 30, 14000, 56000, null, 4, null, null, -30, -24, -9, -9, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000065', 'dededede-0000-4000-8000-000000000016', 'Shoot: today', 'in_production', null, null, '{TV}', '{TV,YouTube}', true, 1, 60, 120000, 120000, null, 0, null, null, -16, -9, 9, null, null, 0, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000066', 'dededede-0000-4000-8000-000000000017', 'Shoot: tomorrow', 'in_production', null, null, '{TV}', '{TV,YouTube}', true, 1, 60, 120000, 120000, null, 0, null, null, -16, -9, 10, null, null, 1, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000067', 'dededede-0000-4000-8000-000000000018', 'Shoot: this week', 'in_production', null, null, '{TV}', '{TV,YouTube}', true, 1, 60, 120000, 120000, null, 0, null, null, -16, -9, 13, null, null, 4, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000068', 'dededede-0000-4000-8000-000000000019', 'Shoot: later', 'in_production', null, null, '{TV}', '{TV,YouTube}', true, 1, 60, 120000, 120000, null, 0, null, null, -16, -9, 27, null, null, 18, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000069', 'dededede-0000-4000-8000-000000000020', 'Edge: no price yet', 'in_production', null, null, '{Reel}', '{Instagram}', true, 2, 30, null, null, null, 0, null, null, -16, -9, 6, null, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000070', 'dededede-0000-4000-8000-000000000021', 'Edge: no delivery date', 'accepted', null, null, '{Reel}', '{Instagram}', true, 3, 30, 12000, 36000, null, 0, null, null, -16, -9, null, null, null, null, 'not_needed', null, null, null, -9),
      ('dededede-0000-4000-8001-000000000071', 'dededede-0000-4000-8000-000000000001', 'Menu reels', 'inquiry', null, 'Short reels showing the new range with the offer price on screen.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -1, null, null, null, null, null, 'not_needed', null, null, null, -1),
      ('dededede-0000-4000-8001-000000000072', 'dededede-0000-4000-8000-000000000001', 'Ramzan hours', 'inquiry', null, 'One clean product video for Facebook and Instagram.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -10, null, null, null, null, null, 'not_needed', null, null, null, -10),
      ('dededede-0000-4000-8001-000000000073', 'dededede-0000-4000-8000-000000000001', 'Delivery service', 'inquiry', null, 'Reels for the sale week, in Urdu with English captions.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -19, null, null, null, null, null, 'not_needed', null, null, null, -19),
      ('dededede-0000-4000-8001-000000000074', 'dededede-0000-4000-8000-000000000001', 'Second branch', 'inquiry', null, 'A story series introducing the team and the shop.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -28, null, null, null, null, null, 'not_needed', null, null, null, -28),
      ('dededede-0000-4000-8001-000000000075', 'dededede-0000-4000-8000-000000000026', 'Ramzan special enquiry', 'inquiry', null, 'A television spot for the season, with a voice over.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -68, null, null, null, null, null, 'not_needed', null, null, null, -68),
      ('dededede-0000-4000-8001-000000000076', 'dededede-0000-4000-8000-000000000022', 'Wedding season enquiry', 'inquiry', null, 'Short reels showing the new range with the offer price on screen.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -85, null, null, null, null, null, 'not_needed', null, null, null, -85),
      ('dededede-0000-4000-8001-000000000077', 'dededede-0000-4000-8000-000000000023', 'New branch launch enquiry', 'inquiry', null, 'One clean product video for Facebook and Instagram.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -102, null, null, null, null, null, 'not_needed', null, null, null, -102),
      ('dededede-0000-4000-8001-000000000078', 'dededede-0000-4000-8000-000000000024', 'Anniversary sale enquiry', 'inquiry', null, 'Reels for the sale week, in Urdu with English captions.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -119, null, null, null, null, null, 'not_needed', null, null, null, -119),
      ('dededede-0000-4000-8001-000000000079', 'dededede-0000-4000-8000-000000000025', 'Back to school enquiry', 'inquiry', null, 'A story series introducing the team and the shop.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -136, null, null, null, null, null, 'not_needed', null, null, null, -136),
      ('dededede-0000-4000-8001-000000000080', 'dededede-0000-4000-8000-000000000026', 'Independence Day enquiry', 'inquiry', null, 'A television spot for the season, with a voice over.', '{Reel}', '{Instagram}', true, null, 30, null, null, null, 0, null, null, -153, null, null, null, null, null, 'not_needed', null, null, null, -153)
  ) v(id, client, title, stage, package, requirement, types, platforms, uniform, ad_count, duration, unit, total, discount, delivered_count, reason, refused,
      inquiry, locked, due, delivered, follow, shoot, product, expected, received, notes, changed);

  -- Adding the ads updates their project; this keeps the past activity dates.
  alter table public.projects disable trigger projects_updated_at;
  insert into public.project_ads (owner_id, project_id, position, title, ad_type, platform, duration_sec, price, delivered_on)
  select owner, v.project::uuid, v.position, v.title, v.ad_type, v.platform, v.seconds, v.price, today + v.delivered::int
  from (values
      ('dededede-0000-4000-8001-000000000005', 1, 'Intro reel', 'Reel', 'Instagram', 20, 18000, -38),
      ('dededede-0000-4000-8001-000000000005', 2, 'Offer reel', 'Reel', 'Instagram', 30, 22000, -38),
      ('dededede-0000-4000-8001-000000000014', 1, 'Opening reel', 'Reel', 'Instagram', 30, 25000, -70),
      ('dededede-0000-4000-8001-000000000014', 2, 'Product close-up', 'Story', 'TikTok', 15, 12000, -70),
      ('dededede-0000-4000-8001-000000000014', 3, 'Offer card', 'Reel', 'Instagram', 10, 8000, -70),
      ('dededede-0000-4000-8001-000000000021', 1, 'Teaser', 'Reel', 'Instagram', 15, 15000, -98),
      ('dededede-0000-4000-8001-000000000021', 2, 'Main film', 'Reel', 'Instagram', 60, 60000, -98),
      ('dededede-0000-4000-8001-000000000025', 1, 'Morning story', 'Reel', 'Instagram', 15, 7000, -126),
      ('dededede-0000-4000-8001-000000000025', 2, 'Evening story', 'Reel', 'Instagram', 15, 7000, -126),
      ('dededede-0000-4000-8001-000000000025', 3, 'Weekend reel', 'Reel', 'Instagram', 45, 26000, -126),
      ('dededede-0000-4000-8001-000000000044', 1, 'Hero reel', 'Reel', 'Instagram', 30, 30000, -1),
      ('dededede-0000-4000-8001-000000000044', 2, 'Story one', 'Story', 'Instagram', 15, 8000, -1),
      ('dededede-0000-4000-8001-000000000044', 3, 'Story two', 'Reel', 'Instagram', 15, 8000, null),
      ('dededede-0000-4000-8001-000000000044', 4, 'Offer story', 'Story', 'Instagram', 10, 6000, null),
      ('dededede-0000-4000-8001-000000000049', 1, 'Shop tour', 'Reel', 'Instagram', 45, 28000, 0),
      ('dededede-0000-4000-8001-000000000049', 2, 'Offer reel', 'Reel', 'Instagram', 20, 14000, 0),
      ('dededede-0000-4000-8001-000000000058', 1, 'Launch reel', 'Reel', 'Instagram', 30, 24000, null),
      ('dededede-0000-4000-8001-000000000058', 2, 'Still posts', 'Post', 'Instagram', 15, 9000, null),
      ('dededede-0000-4000-8001-000000000058', 3, 'Recap', 'Reel', 'Instagram', 20, 12000, null),
      ('dededede-0000-4000-8001-000000000062', 1, 'Main reel', 'Reel', 'Instagram', 30, 30000, -9),
      ('dededede-0000-4000-8001-000000000062', 2, 'Cut down', 'Reel', 'Instagram', 15, 10000, -9)
  ) v(project, position, title, ad_type, platform, seconds, price, delivered);
  alter table public.projects enable trigger projects_updated_at;

  insert into public.scripts (owner_id, project_id, version, body, sent_on)
  select owner, v.project::uuid, v.version, v.body, today + v.sent::int
  from (values
      ('dededede-0000-4000-8001-000000000001', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -24),
      ('dededede-0000-4000-8001-000000000003', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -22),
      ('dededede-0000-4000-8001-000000000005', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -54),
      ('dededede-0000-4000-8001-000000000007', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -52),
      ('dededede-0000-4000-8001-000000000009', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -50),
      ('dededede-0000-4000-8001-000000000011', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -53),
      ('dededede-0000-4000-8001-000000000013', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -83),
      ('dededede-0000-4000-8001-000000000015', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -81),
      ('dededede-0000-4000-8001-000000000017', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -114),
      ('dededede-0000-4000-8001-000000000019', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -112),
      ('dededede-0000-4000-8001-000000000021', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -110),
      ('dededede-0000-4000-8001-000000000023', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -144),
      ('dededede-0000-4000-8001-000000000025', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -142),
      ('dededede-0000-4000-8001-000000000027', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -173),
      ('dededede-0000-4000-8001-000000000029', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -171),
      ('dededede-0000-4000-8001-000000000031', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -20),
      ('dededede-0000-4000-8001-000000000033', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -78),
      ('dededede-0000-4000-8001-000000000035', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -136),
      ('dededede-0000-4000-8001-000000000037', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -14),
      ('dededede-0000-4000-8001-000000000055', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -10),
      ('dededede-0000-4000-8001-000000000056', 1, E'A customer asks for a recommendation.\nThe owner answers across the counter.\nClose with the phone number.', -8),
      ('dededede-0000-4000-8001-000000000056', 2, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -4),
      ('dededede-0000-4000-8001-000000000057', 1, E'Behind the scenes of a normal morning.\nVoice over from the owner.\nLogo and tagline at the end.', -3),
      ('dededede-0000-4000-8001-000000000058', 1, E'Open on the shop front at opening time.\nShow three best sellers close up.\nEnd on the offer and the address.', -7),
      ('dededede-0000-4000-8001-000000000058', 2, E'A customer asks for a recommendation.\nThe owner answers across the counter.\nClose with the phone number.', -2),
      ('dededede-0000-4000-8001-000000000059', 1, E'Start with the problem in one line.\nShow the product solving it.\nFinish on the price and where to buy.', -1),
      ('dededede-0000-4000-8001-000000000060', 1, E'Behind the scenes of a normal morning.\nVoice over from the owner.\nLogo and tagline at the end.', null)
  ) v(project, version, body, sent);

  insert into public.payments (owner_id, project_id, amount, kind, method, reference, paid_on)
  select owner, v.project::uuid, v.amount, v.kind::public.payment_kind, v.method::public.payment_method, v.reference, today + v.paid
  from (values
      ('dededede-0000-4000-8001-000000000001', 6000, 'advance', 'jazzcash', 'DEMO-TXN-0001', -21),
      ('dededede-0000-4000-8001-000000000001', 6000, 'final', 'easypaisa', 'DEMO-TXN-0002', -8),
      ('dededede-0000-4000-8001-000000000002', 18000, 'advance', 'cash', 'DEMO-INV-0003', -20),
      ('dededede-0000-4000-8001-000000000002', 18000, 'final', 'cheque', 'DEMO-INV-0004', -11),
      ('dededede-0000-4000-8001-000000000003', 20000, 'advance', 'card', 'DEMO-TXN-0005', -19),
      ('dededede-0000-4000-8001-000000000003', 20000, 'final', 'bank_transfer', 'DEMO-TXN-0006', -9),
      ('dededede-0000-4000-8001-000000000004', 50000, 'advance', 'jazzcash', 'DEMO-TXN-0007', -18),
      ('dededede-0000-4000-8001-000000000004', 50000, 'final', 'easypaisa', 'DEMO-TXN-0008', -9),
      ('dededede-0000-4000-8001-000000000005', 20000, 'advance', 'cash', 'DEMO-INV-0009', -51),
      ('dededede-0000-4000-8001-000000000005', 20000, 'final', 'cheque', 'DEMO-INV-0010', -38),
      ('dededede-0000-4000-8001-000000000006', 18000, 'advance', 'card', 'DEMO-TXN-0011', -50),
      ('dededede-0000-4000-8001-000000000006', 18000, 'final', 'bank_transfer', 'DEMO-TXN-0012', -41),
      ('dededede-0000-4000-8001-000000000007', 47500, 'advance', 'jazzcash', 'DEMO-TXN-0013', -49),
      ('dededede-0000-4000-8001-000000000007', 47500, 'final', 'easypaisa', 'DEMO-TXN-0014', -39),
      ('dededede-0000-4000-8001-000000000008', 50000, 'advance', 'cash', 'DEMO-INV-0015', -48),
      ('dededede-0000-4000-8001-000000000008', 50000, 'final', 'cheque', 'DEMO-INV-0016', -39),
      ('dededede-0000-4000-8001-000000000009', 6000, 'advance', 'card', 'DEMO-TXN-0017', -47),
      ('dededede-0000-4000-8001-000000000009', 6000, 'final', 'bank_transfer', 'DEMO-TXN-0018', -38),
      ('dededede-0000-4000-8001-000000000010', 20000, 'advance', 'jazzcash', 'DEMO-TXN-0019', -51),
      ('dededede-0000-4000-8001-000000000010', 20000, 'final', 'easypaisa', 'DEMO-TXN-0020', -41),
      ('dededede-0000-4000-8001-000000000011', 30000, 'advance', 'cash', 'DEMO-INV-0021', -50),
      ('dededede-0000-4000-8001-000000000011', 30000, 'final', 'cheque', 'DEMO-INV-0022', -39),
      ('dededede-0000-4000-8001-000000000012', 50000, 'advance', 'card', 'DEMO-TXN-0023', -81),
      ('dededede-0000-4000-8001-000000000012', 50000, 'final', 'bank_transfer', 'DEMO-TXN-0024', -72),
      ('dededede-0000-4000-8001-000000000013', 6000, 'advance', 'jazzcash', 'DEMO-TXN-0025', -80),
      ('dededede-0000-4000-8001-000000000013', 6000, 'final', 'easypaisa', 'DEMO-TXN-0026', -67),
      ('dededede-0000-4000-8001-000000000014', 22500, 'advance', 'cash', 'DEMO-INV-0027', -79),
      ('dededede-0000-4000-8001-000000000014', 22500, 'final', 'cheque', 'DEMO-INV-0028', -70),
      ('dededede-0000-4000-8001-000000000015', 30000, 'advance', 'card', 'DEMO-TXN-0029', -78),
      ('dededede-0000-4000-8001-000000000015', 30000, 'final', 'bank_transfer', 'DEMO-TXN-0030', -68),
      ('dededede-0000-4000-8001-000000000016', 50000, 'advance', 'jazzcash', 'DEMO-TXN-0031', -77),
      ('dededede-0000-4000-8001-000000000016', 50000, 'final', 'easypaisa', 'DEMO-TXN-0032', -72),
      ('dededede-0000-4000-8001-000000000017', 6000, 'advance', 'cash', 'DEMO-INV-0033', -111),
      ('dededede-0000-4000-8001-000000000017', 6000, 'final', 'cheque', 'DEMO-INV-0034', -98),
      ('dededede-0000-4000-8001-000000000018', 18000, 'advance', 'card', 'DEMO-TXN-0035', -110),
      ('dededede-0000-4000-8001-000000000018', 18000, 'final', 'bank_transfer', 'DEMO-TXN-0036', -101),
      ('dededede-0000-4000-8001-000000000019', 30000, 'advance', 'jazzcash', 'DEMO-TXN-0037', -109),
      ('dededede-0000-4000-8001-000000000019', 30000, 'final', 'easypaisa', 'DEMO-TXN-0038', -99),
      ('dededede-0000-4000-8001-000000000020', 50000, 'advance', 'cash', 'DEMO-INV-0039', -108),
      ('dededede-0000-4000-8001-000000000020', 50000, 'final', 'cheque', 'DEMO-INV-0040', -99),
      ('dededede-0000-4000-8001-000000000021', 37500, 'advance', 'card', 'DEMO-TXN-0041', -107),
      ('dededede-0000-4000-8001-000000000021', 37500, 'final', 'bank_transfer', 'DEMO-TXN-0042', -98),
      ('dededede-0000-4000-8001-000000000022', 18000, 'advance', 'jazzcash', 'DEMO-TXN-0043', -111),
      ('dededede-0000-4000-8001-000000000022', 18000, 'final', 'easypaisa', 'DEMO-TXN-0044', -101),
      ('dededede-0000-4000-8001-000000000023', 30000, 'advance', 'cash', 'DEMO-INV-0045', -141),
      ('dededede-0000-4000-8001-000000000023', 30000, 'final', 'cheque', 'DEMO-INV-0046', -131),
      ('dededede-0000-4000-8001-000000000024', 50000, 'advance', 'card', 'DEMO-TXN-0047', -140),
      ('dededede-0000-4000-8001-000000000024', 50000, 'final', 'bank_transfer', 'DEMO-TXN-0048', -131),
      ('dededede-0000-4000-8001-000000000025', 20000, 'advance', 'jazzcash', 'DEMO-TXN-0049', -139),
      ('dededede-0000-4000-8001-000000000025', 20000, 'final', 'easypaisa', 'DEMO-TXN-0050', -126),
      ('dededede-0000-4000-8001-000000000026', 18000, 'advance', 'cash', 'DEMO-INV-0051', -171),
      ('dededede-0000-4000-8001-000000000026', 18000, 'final', 'cheque', 'DEMO-INV-0052', -162),
      ('dededede-0000-4000-8001-000000000027', 30000, 'advance', 'card', 'DEMO-TXN-0053', -170),
      ('dededede-0000-4000-8001-000000000027', 30000, 'final', 'bank_transfer', 'DEMO-TXN-0054', -160),
      ('dededede-0000-4000-8001-000000000028', 50000, 'advance', 'jazzcash', 'DEMO-TXN-0055', -169),
      ('dededede-0000-4000-8001-000000000028', 50000, 'final', 'easypaisa', 'DEMO-TXN-0056', -160),
      ('dededede-0000-4000-8001-000000000029', 6000, 'advance', 'cash', 'DEMO-INV-0057', -168),
      ('dededede-0000-4000-8001-000000000029', 6000, 'final', 'cheque', 'DEMO-INV-0058', -155),
      ('dededede-0000-4000-8001-000000000030', 18000, 'advance', 'card', 'DEMO-TXN-0059', -167),
      ('dededede-0000-4000-8001-000000000030', 18000, 'final', 'bank_transfer', 'DEMO-TXN-0060', -162),
      ('dededede-0000-4000-8001-000000000042', 20000, 'advance', 'jazzcash', 'DEMO-TXN-0061', -9),
      ('dededede-0000-4000-8001-000000000043', 25000, 'advance', 'easypaisa', 'DEMO-TXN-0062', -8),
      ('dededede-0000-4000-8001-000000000044', 26000, 'advance', 'cash', 'DEMO-INV-0063', -9),
      ('dededede-0000-4000-8001-000000000046', 30000, 'partial', 'cheque', 'DEMO-INV-0064', -2),
      ('dededede-0000-4000-8001-000000000048', 90000, 'advance', 'card', 'DEMO-TXN-0065', -20),
      ('dededede-0000-4000-8001-000000000048', 30000, 'partial', 'bank_transfer', 'DEMO-TXN-0066', -5),
      ('dededede-0000-4000-8001-000000000049', 15000, 'advance', 'jazzcash', 'DEMO-TXN-0067', -10),
      ('dededede-0000-4000-8001-000000000050', 30000, 'final', 'easypaisa', 'DEMO-TXN-0068', -3),
      ('dededede-0000-4000-8001-000000000051', 30000, 'final', 'cash', 'DEMO-INV-0069', -3),
      ('dededede-0000-4000-8001-000000000052', 30000, 'final', 'cheque', 'DEMO-INV-0070', -3),
      ('dededede-0000-4000-8001-000000000053', 30000, 'final', 'card', 'DEMO-TXN-0071', -3),
      ('dededede-0000-4000-8001-000000000054', 30000, 'final', 'bank_transfer', 'DEMO-TXN-0072', -3),
      ('dededede-0000-4000-8001-000000000061', 20000, 'advance', 'jazzcash', 'DEMO-TXN-0073', -24),
      ('dededede-0000-4000-8001-000000000061', 20000, 'final', 'easypaisa', 'DEMO-TXN-0074', -9),
      ('dededede-0000-4000-8001-000000000062', 20000, 'advance', 'cash', 'DEMO-INV-0075', -24),
      ('dededede-0000-4000-8001-000000000062', 20000, 'final', 'cheque', 'DEMO-INV-0076', -9),
      ('dededede-0000-4000-8001-000000000063', 24000, 'advance', 'card', 'DEMO-TXN-0077', -24),
      ('dededede-0000-4000-8001-000000000063', 24000, 'final', 'bank_transfer', 'DEMO-TXN-0078', -9),
      ('dededede-0000-4000-8001-000000000064', 28000, 'advance', 'jazzcash', 'DEMO-TXN-0079', -24),
      ('dededede-0000-4000-8001-000000000064', 28000, 'final', 'easypaisa', 'DEMO-TXN-0080', -9),
      ('dededede-0000-4000-8001-000000000065', 60000, 'advance', 'cash', 'DEMO-INV-0081', -9),
      ('dededede-0000-4000-8001-000000000066', 60000, 'advance', 'cheque', 'DEMO-INV-0082', -9),
      ('dededede-0000-4000-8001-000000000067', 60000, 'advance', 'card', 'DEMO-TXN-0083', -9),
      ('dededede-0000-4000-8001-000000000068', 60000, 'advance', 'bank_transfer', 'DEMO-TXN-0084', -9),
      ('dededede-0000-4000-8001-000000000070', 36000, 'final', 'jazzcash', 'DEMO-TXN-0085', -6)
  ) v(project, amount, kind, method, reference, paid);

  insert into public.revisions (owner_id, project_id, requested_on, details, done_on)
  select owner, v.project::uuid, today + v.requested, v.details, today + v.done::int
  from (values
      ('dededede-0000-4000-8001-000000000061', -6, 'Shorten the intro', null),
      ('dededede-0000-4000-8001-000000000062', -2, 'Change the closing card', null),
      ('dededede-0000-4000-8001-000000000063', -1, 'Use the new logo', null),
      ('dededede-0000-4000-8001-000000000063', -8, 'Fix the Urdu caption', -5),
      ('dededede-0000-4000-8001-000000000064', 0, 'Slower pace in the middle', null),
      ('dededede-0000-4000-8001-000000000064', 0, 'Add the branch address', null),
      ('dededede-0000-4000-8001-000000000064', 0, 'Brighter colour grade', null)
  ) v(project, requested, details, done);
end
$demo$;

commit;

-- What is there now. The month figures cover your whole database, demo and real together.
with demo as (select id from public.projects where client_id::text like 'dededede-%')
select
  (select count(*) from public.clients where id::text like 'dededede-%') as demo_clients,
  (select count(*) from demo) as demo_projects,
  (select count(*) from public.packages where id::text like 'dededede-%') as demo_packages,
  (select count(*) from public.project_ads where project_id in (select id from demo)) as demo_ads,
  (select count(*) from public.scripts where project_id in (select id from demo)) as demo_scripts,
  (select count(*) from public.payments where project_id in (select id from demo)) as demo_payments,
  (select count(*) from public.revisions where project_id in (select id from demo)) as demo_revisions,
  public.period_summary(date_trunc('month', public.local_today())::date, (date_trunc('month', public.local_today()) + interval '1 month - 1 day')::date) as this_month;
