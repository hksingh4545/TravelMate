
BEGIN;

-- User profiles
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trips
CREATE TABLE public.trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    destination TEXT NOT NULL,
    start_date DATE,
    end_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = id);

-- Trips policies
CREATE POLICY "Users can view own trips"
ON public.trips FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own trips"
ON public.trips FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own trips"
ON public.trips FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own trips"
ON public.trips FOR DELETE
USING (auth.uid() = user_id);

-- Add currency support to existing trips table
ALTER TABLE public.trips
ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR';

ALTER TABLE public.trips
ADD CONSTRAINT trips_currency_code_check
CHECK (currency ~ '^[A-Z]{3}$');

-- =====================================================
-- 1. COMMON UPDATED_AT FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


-- =====================================================
-- 2. TRIPS: SUPPORT INTERNATIONAL CURRENCIES
-- Existing trips table is preserved.
-- =====================================================

ALTER TABLE public.trips
    ALTER COLUMN currency SET DEFAULT 'INR';

DO $$
DECLARE
    constraint_record RECORD;
BEGIN
    FOR constraint_record IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'public.trips'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%currency%'
    LOOP
        EXECUTE format(
            'ALTER TABLE public.trips DROP CONSTRAINT %I',
            constraint_record.conname
        );
    END LOOP;
END;
$$;

ALTER TABLE public.trips
    ADD CONSTRAINT trips_currency_code_check
    CHECK (currency ~ '^[A-Z]{3}$');


-- =====================================================
-- 3. ITINERARY DAYS
-- One record per day of a trip.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.itinerary_days (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    trip_id UUID NOT NULL
        REFERENCES public.trips(id) ON DELETE CASCADE,

    day_number INTEGER NOT NULL CHECK (day_number > 0),

    date DATE NOT NULL,

    title TEXT NOT NULL,

    notes TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT unique_trip_day
        UNIQUE (trip_id, day_number),

    CONSTRAINT unique_trip_date
        UNIQUE (trip_id, date)
);


-- =====================================================
-- 4. VALIDATE ITINERARY DAY AGAINST TRIP DATES
-- =====================================================
CREATE OR REPLACE FUNCTION public.validate_itinerary_day()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    trip_start DATE;
    trip_end DATE;
BEGIN
    SELECT start_date, end_date
    INTO trip_start, trip_end
    FROM public.trips
    WHERE id = NEW.trip_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Trip does not exist';
    END IF;

    IF trip_start IS NULL OR trip_end IS NULL THEN
        RAISE EXCEPTION
            'Trip start and end dates are required for itinerary creation';
    END IF;

    IF NEW.date < trip_start OR NEW.date > trip_end THEN
        RAISE EXCEPTION
            'Itinerary date must be within trip dates';
    END IF;

    IF NEW.date <> trip_start + (NEW.day_number - 1) THEN
        RAISE EXCEPTION
            'Day number must correspond to the trip date';
    END IF;

    RETURN NEW;
END;
$$;


DROP TRIGGER IF EXISTS trg_validate_itinerary_day
ON public.itinerary_days;

CREATE TRIGGER trg_validate_itinerary_day
BEFORE INSERT OR UPDATE
ON public.itinerary_days
FOR EACH ROW
EXECUTE FUNCTION public.validate_itinerary_day();


-- Prevent changing trip dates if existing itinerary days
-- would become invalid.

CREATE OR REPLACE FUNCTION public.validate_trip_date_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.itinerary_days d
        WHERE d.trip_id = NEW.id
          AND (
              d.date < NEW.start_date
              OR d.date > NEW.end_date
              OR d.date <> NEW.start_date + (d.day_number - 1)
          )
    ) THEN
        RAISE EXCEPTION
            'Trip dates cannot be changed because existing itinerary days would become invalid';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_trip_date_changes
ON public.trips;

CREATE TRIGGER trg_validate_trip_date_changes
BEFORE UPDATE OF start_date, end_date
ON public.trips
FOR EACH ROW
EXECUTE FUNCTION public.validate_trip_date_changes();


-- =====================================================
-- 5. ACTIVITIES
-- Multiple activities can belong to one itinerary day.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    itinerary_day_id UUID NOT NULL
        REFERENCES public.itinerary_days(id) ON DELETE CASCADE,

    title TEXT NOT NULL,

    description TEXT NOT NULL DEFAULT '',

    location TEXT,

    start_time TIME,

    end_time TIME,

    sort_order INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_activity_time
        CHECK (
            start_time IS NULL
            OR end_time IS NULL
            OR end_time > start_time
        )
);


-- =====================================================
-- 6. PLACES
-- Supports both trip places and saved places.
-- trip_id NULL = personal saved-place library.
-- trip_id NOT NULL = place associated with a trip.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.places (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    trip_id UUID
        REFERENCES public.trips(id) ON DELETE CASCADE,

    name TEXT NOT NULL,

    category TEXT NOT NULL DEFAULT 'OTHER',

    location TEXT NOT NULL,

    latitude DOUBLE PRECISION,

    longitude DOUBLE PRECISION,

    description TEXT NOT NULL DEFAULT '',

    is_saved BOOLEAN NOT NULL DEFAULT TRUE,

    is_visited BOOLEAN NOT NULL DEFAULT FALSE,

    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_place_coordinates
        CHECK (
            (latitude IS NULL AND longitude IS NULL)
            OR
            (
                latitude BETWEEN -90 AND 90
                AND longitude BETWEEN -180 AND 180
            )
        )
);


-- =====================================================
-- 7. EXPENSES
-- Amounts are recorded in the trip's currency.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    trip_id UUID NOT NULL
        REFERENCES public.trips(id) ON DELETE CASCADE,

    category TEXT NOT NULL
        CHECK (
            category IN (
                'TRAVEL',
                'FOOD',
                'SIGHTSEEING',
                'STAY',
                'SHOPPING',
                'TRANSPORT',
                'OTHER'
            )
        ),

    description TEXT NOT NULL,

    amount NUMERIC(12,2) NOT NULL
        CHECK (amount > 0),

    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,

    notes TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =====================================================
-- 8. NOTIFICATIONS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    trip_id UUID
        REFERENCES public.trips(id) ON DELETE SET NULL,

    title TEXT NOT NULL,

    message TEXT NOT NULL,

    notification_type TEXT NOT NULL DEFAULT 'GENERAL',

    is_read BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =====================================================
-- 9. INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_trips_user_id
    ON public.trips(user_id);

CREATE INDEX IF NOT EXISTS idx_itinerary_days_trip
    ON public.itinerary_days(trip_id);

CREATE INDEX IF NOT EXISTS idx_activities_day
    ON public.activities(itinerary_day_id);

CREATE INDEX IF NOT EXISTS idx_activities_sort
    ON public.activities(itinerary_day_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_places_user
    ON public.places(user_id);

CREATE INDEX IF NOT EXISTS idx_places_trip
    ON public.places(trip_id);

CREATE INDEX IF NOT EXISTS idx_places_saved
    ON public.places(user_id, is_saved)
    WHERE is_saved = TRUE;

CREATE INDEX IF NOT EXISTS idx_expenses_trip
    ON public.expenses(trip_id);

CREATE INDEX IF NOT EXISTS idx_expenses_date
    ON public.expenses(trip_id, expense_date);

CREATE INDEX IF NOT EXISTS idx_notifications_user
    ON public.notifications(user_id);

CREATE INDEX IF NOT EXISTS idx_notifications_unread
    ON public.notifications(user_id, created_at DESC)
    WHERE is_read = FALSE;


-- =====================================================
-- 10. UPDATED_AT TRIGGERS
-- =====================================================

DROP TRIGGER IF EXISTS trg_itinerary_days_updated_at
ON public.itinerary_days;

CREATE TRIGGER trg_itinerary_days_updated_at
BEFORE UPDATE ON public.itinerary_days
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


DROP TRIGGER IF EXISTS trg_activities_updated_at
ON public.activities;

CREATE TRIGGER trg_activities_updated_at
BEFORE UPDATE ON public.activities
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


DROP TRIGGER IF EXISTS trg_places_updated_at
ON public.places;

CREATE TRIGGER trg_places_updated_at
BEFORE UPDATE ON public.places
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


DROP TRIGGER IF EXISTS trg_expenses_updated_at
ON public.expenses;

CREATE TRIGGER trg_expenses_updated_at
BEFORE UPDATE ON public.expenses
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


DROP TRIGGER IF EXISTS trg_notifications_updated_at
ON public.notifications;

CREATE TRIGGER trg_notifications_updated_at
BEFORE UPDATE ON public.notifications
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- =====================================================
-- 11. ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;


-- =====================================================
-- 12. ITINERARY DAYS POLICIES
-- =====================================================

DROP POLICY IF EXISTS "itinerary_days_select"
ON public.itinerary_days;

CREATE POLICY "itinerary_days_select"
ON public.itinerary_days
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = itinerary_days.trip_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "itinerary_days_insert"
ON public.itinerary_days;

CREATE POLICY "itinerary_days_insert"
ON public.itinerary_days
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = itinerary_days.trip_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "itinerary_days_update"
ON public.itinerary_days;

CREATE POLICY "itinerary_days_update"
ON public.itinerary_days
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = itinerary_days.trip_id
          AND t.user_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = itinerary_days.trip_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "itinerary_days_delete"
ON public.itinerary_days;

CREATE POLICY "itinerary_days_delete"
ON public.itinerary_days
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = itinerary_days.trip_id
          AND t.user_id = auth.uid()
    )
);


-- =====================================================
-- 13. ACTIVITIES POLICIES
-- =====================================================

DROP POLICY IF EXISTS "activities_select"
ON public.activities;

CREATE POLICY "activities_select"
ON public.activities
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.itinerary_days d
        JOIN public.trips t ON t.id = d.trip_id
        WHERE d.id = activities.itinerary_day_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "activities_insert"
ON public.activities;

CREATE POLICY "activities_insert"
ON public.activities
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.itinerary_days d
        JOIN public.trips t ON t.id = d.trip_id
        WHERE d.id = activities.itinerary_day_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "activities_update"
ON public.activities;

CREATE POLICY "activities_update"
ON public.activities
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.itinerary_days d
        JOIN public.trips t ON t.id = d.trip_id
        WHERE d.id = activities.itinerary_day_id
          AND t.user_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.itinerary_days d
        JOIN public.trips t ON t.id = d.trip_id
        WHERE d.id = activities.itinerary_day_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "activities_delete"
ON public.activities;

CREATE POLICY "activities_delete"
ON public.activities
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.itinerary_days d
        JOIN public.trips t ON t.id = d.trip_id
        WHERE d.id = activities.itinerary_day_id
          AND t.user_id = auth.uid()
    )
);


-- =====================================================
-- 14. PLACES POLICIES
-- =====================================================

DROP POLICY IF EXISTS "places_select"
ON public.places;

CREATE POLICY "places_select"
ON public.places
FOR SELECT
TO authenticated
USING (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = places.trip_id
              AND t.user_id = auth.uid()
        )
    )
);

DROP POLICY IF EXISTS "places_insert"
ON public.places;

CREATE POLICY "places_insert"
ON public.places
FOR INSERT
TO authenticated
WITH CHECK (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = places.trip_id
              AND t.user_id = auth.uid()
        )
    )
);

DROP POLICY IF EXISTS "places_update"
ON public.places;

CREATE POLICY "places_update"
ON public.places
FOR UPDATE
TO authenticated
USING (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = places.trip_id
              AND t.user_id = auth.uid()
        )
    )
)
WITH CHECK (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = places.trip_id
              AND t.user_id = auth.uid()
        )
    )
);

DROP POLICY IF EXISTS "places_delete"
ON public.places;

CREATE POLICY "places_delete"
ON public.places
FOR DELETE
TO authenticated
USING (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = places.trip_id
              AND t.user_id = auth.uid()
        )
    )
);


-- =====================================================
-- 15. EXPENSES POLICIES
-- =====================================================

DROP POLICY IF EXISTS "expenses_select"
ON public.expenses;

CREATE POLICY "expenses_select"
ON public.expenses
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = expenses.trip_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "expenses_insert"
ON public.expenses;

CREATE POLICY "expenses_insert"
ON public.expenses
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = expenses.trip_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "expenses_update"
ON public.expenses;

CREATE POLICY "expenses_update"
ON public.expenses
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = expenses.trip_id
          AND t.user_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = expenses.trip_id
          AND t.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "expenses_delete"
ON public.expenses;

CREATE POLICY "expenses_delete"
ON public.expenses
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = expenses.trip_id
          AND t.user_id = auth.uid()
    )
);


-- =====================================================
-- 16. NOTIFICATIONS POLICIES
-- =====================================================

DROP POLICY IF EXISTS "notifications_select"
ON public.notifications;

CREATE POLICY "notifications_select"
ON public.notifications
FOR SELECT
TO authenticated
USING (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = notifications.trip_id
              AND t.user_id = auth.uid()
        )
    )
);

DROP POLICY IF EXISTS "notifications_insert"
ON public.notifications;

CREATE POLICY "notifications_insert"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = notifications.trip_id
              AND t.user_id = auth.uid()
        )
    )
);

DROP POLICY IF EXISTS "notifications_update"
ON public.notifications;

CREATE POLICY "notifications_update"
ON public.notifications
FOR UPDATE
TO authenticated
USING (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = notifications.trip_id
              AND t.user_id = auth.uid()
        )
    )
)
WITH CHECK (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = notifications.trip_id
              AND t.user_id = auth.uid()
        )
    )
);

DROP POLICY IF EXISTS "notifications_delete"
ON public.notifications;

CREATE POLICY "notifications_delete"
ON public.notifications
FOR DELETE
TO authenticated
USING (
    user_id = auth.uid()
    AND (
        trip_id IS NULL
        OR EXISTS (
            SELECT 1
            FROM public.trips t
            WHERE t.id = notifications.trip_id
              AND t.user_id = auth.uid()
        )
    )
);


COMMIT;
