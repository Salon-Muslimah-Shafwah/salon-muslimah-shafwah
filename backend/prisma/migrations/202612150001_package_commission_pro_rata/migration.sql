CREATE FUNCTION package_commission_percent(package_id bigint, item_price double precision)
RETURNS double precision
LANGUAGE sql STABLE
AS $$
  WITH components AS (
    SELECT
      (
        SELECT CASE WHEN bool_and(jsonb_typeof(value) = 'number') THEN
          MIN(CASE WHEN jsonb_typeof(value) = 'number' THEN value::numeric END)
        END
        FROM jsonb_array_elements(
          CASE WHEN t.prices IS JSON ARRAY THEN t.prices::jsonb ELSE '[]'::jsonb END
        )
      ) AS base_price,
      t.staff_commission_value::numeric AS rate
    FROM treatment_package_items p
    JOIN treatment t ON t.id = p.treatment_id
    WHERE p.package_id = $1
  ),
  weighted AS (
    SELECT *, SUM(base_price) OVER () AS total_base FROM components
  )
  SELECT CASE
    WHEN COUNT(*) FILTER (WHERE base_price >= 0 AND rate BETWEEN 0 AND 100) <> COUNT(*)
      OR COALESCE(MAX(total_base), 0) <= 0 THEN NULL
    WHEN $2 = 0 THEN 0
    -- Simpan persen efektif dari jumlah yang sudah dibulatkan per komponen.
    ELSE (SUM(ROUND($2::numeric * base_price * rate / NULLIF(100 * total_base, 0))) * 100 / $2::numeric)::float8
  END
  FROM weighted
$$;
