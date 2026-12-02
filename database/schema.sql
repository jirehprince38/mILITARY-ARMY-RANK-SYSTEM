CREATE TABLE IF NOT EXISTS ranks (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tier TEXT NOT NULL,
  sort_order INTEGER NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS players (
  roblox_user_id BIGINT PRIMARY KEY,
  username TEXT NOT NULL,
  display_name TEXT,
  rank_code TEXT NOT NULL REFERENCES ranks(code),
  division_name TEXT,
  division_rank TEXT,
  division_logo TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT NOT NULL DEFAULT 'system'
);

ALTER TABLE players ADD COLUMN IF NOT EXISTS division_name TEXT;
ALTER TABLE players ADD COLUMN IF NOT EXISTS division_rank TEXT;
ALTER TABLE players ADD COLUMN IF NOT EXISTS division_logo TEXT;

CREATE TABLE IF NOT EXISTS rank_audit (
  id BIGSERIAL PRIMARY KEY,
  roblox_user_id BIGINT NOT NULL,
  username TEXT NOT NULL,
  old_rank_code TEXT,
  new_rank_code TEXT NOT NULL REFERENCES ranks(code),
  changed_by TEXT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migrate the former Recruit code RCT to RC without losing existing personnel/audit records.
-- Move the legacy row out of the way first because sort_order is unique.
UPDATE ranks SET sort_order = 1001 WHERE code = 'RCT';
INSERT INTO ranks (code, name, tier, sort_order)
VALUES ('RC', 'Recruit', 'Enlisted', 1)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name, tier = EXCLUDED.tier, sort_order = EXCLUDED.sort_order;
UPDATE players SET rank_code = 'RC' WHERE rank_code = 'RCT';
UPDATE rank_audit SET new_rank_code = 'RC' WHERE new_rank_code = 'RCT';
DELETE FROM ranks WHERE code = 'RCT';

-- Special pre-enlistment status. The 28 official military ranks remain unchanged.
INSERT INTO ranks (code, name, tier, sort_order)
VALUES ('CIVILIAN', 'Civilian', 'Pre-Enlistment', 0)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name, tier = EXCLUDED.tier, sort_order = EXCLUDED.sort_order;

INSERT INTO ranks (code, name, tier, sort_order) VALUES
('RC','Recruit','Enlisted',1),
('PVT','Private','Enlisted',2),
('PFC','Private First Class','Enlisted',3),
('CPL','Corporal','Enlisted',4),
('SGT','Sergeant','Enlisted',5),
('SSG','Staff Sergeant','Enlisted',6),
('SFC','Sergeant First Class','Enlisted',7),
('MSG','Master Sergeant','Enlisted',8),
('1SG','First Sergeant','Enlisted',9),
('SGM','Sergeant Major','Enlisted',10),
('CSM','Command Sergeant Major','Enlisted',11),
('SMA','Sergeant Major of the Army','Enlisted',12),
('WO1','Warrant Officer 1','Warrant Officer',13),
('CW2','Chief Warrant Officer 2','Warrant Officer',14),
('CW3','Chief Warrant Officer 3','Warrant Officer',15),
('CW4','Chief Warrant Officer 4','Warrant Officer',16),
('CW5','Chief Warrant Officer 5','Warrant Officer',17),
('2LT','Second Lieutenant','Commissioned Officer',18),
('1LT','First Lieutenant','Commissioned Officer',19),
('CPT','Captain','Commissioned Officer',20),
('MAJ','Major','Commissioned Officer',21),
('LTC','Lieutenant Colonel','Commissioned Officer',22),
('COL','Colonel','Commissioned Officer',23),
('BG','Brigadier General','Commissioned Officer',24),
('MG','Major General','Commissioned Officer',25),
('LTG','Lieutenant General','Commissioned Officer',26),
('GEN','General','Commissioned Officer',27),
('GA','General of the Army','Commissioned Officer',28)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name, tier = EXCLUDED.tier, sort_order = EXCLUDED.sort_order;
