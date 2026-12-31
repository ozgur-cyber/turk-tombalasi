-- ============================================================================
-- 3D TÜRK TOMBALASI — SUPABASE VERİTABANI ŞEMASI (Postgres + Realtime + RLS)
-- ============================================================================
-- Bu dosyayı Supabase Dashboard -> SQL Editor bölümüne yapıştırıp "Run" deyin.
-- Tekrar çalıştırılabilir (idempotent) şekilde hazırlanmıştır.
-- ============================================================================

-- 1. Eklentiler
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Odalar (rooms) Tablosu
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(4) NOT NULL UNIQUE,
  host_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'playing', 'finished')),
  drawn_numbers integer[] NOT NULL DEFAULT '{}',
  current_number integer CHECK (current_number IS NULL OR (current_number >= 1 AND current_number <= 90)),
  auto_draw boolean NOT NULL DEFAULT false,
  auto_draw_interval integer NOT NULL DEFAULT 5
    CHECK (auto_draw_interval >= 2 AND auto_draw_interval <= 30),
  first_cinko_winner jsonb,
  second_cinko_winner jsonb,
  tombala_winner jsonb,
  last_event jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Oyuncular (players) Tablosu
CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 1 AND char_length(name) <= 32),
  is_host boolean NOT NULL DEFAULT false,
  is_playing boolean NOT NULL DEFAULT true,
  card_color text NOT NULL DEFAULT 'red'
    CHECK (card_color IN ('red', 'blue', 'green', 'yellow')),
  card_matrix jsonb NOT NULL,
  marked_numbers integer[] NOT NULL DEFAULT '{}',
  has_first_cinko boolean NOT NULL DEFAULT false,
  has_second_cinko boolean NOT NULL DEFAULT false,
  has_tombala boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now()
);

-- 4. İndeksler
CREATE INDEX IF NOT EXISTS idx_rooms_code ON public.rooms (code);
CREATE INDEX IF NOT EXISTS idx_players_room_id ON public.players (room_id);
CREATE INDEX IF NOT EXISTS idx_players_room_joined ON public.players (room_id, joined_at);

-- 5. updated_at Otomatik Güncelleme Tetikleyicisi
CREATE OR REPLACE FUNCTION public.handle_rooms_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_rooms_updated_at();

-- 6. Row Level Security (RLS) Politikaları
-- Aile içi oda koduyla şifresiz/kayıtsız hızlı katılım için anonim okuma/yazma izinleri.
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rooms_select_all" ON public.rooms;
CREATE POLICY "rooms_select_all"
  ON public.rooms FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "rooms_insert_all" ON public.rooms;
CREATE POLICY "rooms_insert_all"
  ON public.rooms FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(code) = 4);

DROP POLICY IF EXISTS "rooms_update_all" ON public.rooms;
CREATE POLICY "rooms_update_all"
  ON public.rooms FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(code) = 4);

DROP POLICY IF EXISTS "rooms_delete_all" ON public.rooms;
CREATE POLICY "rooms_delete_all"
  ON public.rooms FOR DELETE
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "players_select_all" ON public.players;
CREATE POLICY "players_select_all"
  ON public.players FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "players_insert_all" ON public.players;
CREATE POLICY "players_insert_all"
  ON public.players FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(name)) >= 1);

DROP POLICY IF EXISTS "players_update_all" ON public.players;
CREATE POLICY "players_update_all"
  ON public.players FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(name)) >= 1);

DROP POLICY IF EXISTS "players_delete_all" ON public.players;
CREATE POLICY "players_delete_all"
  ON public.players FOR DELETE
  TO anon, authenticated
  USING (true);

-- 7. Supabase Realtime Yayın Ayarları
ALTER TABLE public.rooms REPLICA IDENTITY FULL;
ALTER TABLE public.players REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'players'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
  END IF;
END;
$$;
