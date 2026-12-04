-- Run once in the Supabase SQL Editor.
-- Reference data for the service type dropdown (not sample data).
INSERT INTO public.service_types (name) VALUES
    ('Oil'), ('Tires'), ('Brakes'), ('Battery'), ('Other')
ON CONFLICT DO NOTHING;
