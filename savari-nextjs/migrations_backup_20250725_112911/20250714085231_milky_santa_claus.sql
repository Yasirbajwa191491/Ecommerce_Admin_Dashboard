ALTER TABLE "user" ADD COLUMN "first_name" text;
ALTER TABLE "user" ADD COLUMN "last_name" text;

UPDATE "user"
SET
  "first_name" = split_part(name, ' ', 1),
  "last_name" = CASE
    WHEN name LIKE '% %' THEN substring(name FROM position(' ' IN name) + 1)
    ELSE ''
  END;