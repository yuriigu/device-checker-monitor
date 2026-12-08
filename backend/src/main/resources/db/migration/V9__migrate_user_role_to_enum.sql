ALTER TABLE users
    ADD COLUMN role VARCHAR(50);

UPDATE users AS u
SET role = r.name
FROM roles AS r
WHERE r.id = u.id_role;

ALTER TABLE users
    ALTER COLUMN role SET NOT NULL;

ALTER TABLE users
    DROP CONSTRAINT fk_users_role,
    DROP COLUMN id_role;
