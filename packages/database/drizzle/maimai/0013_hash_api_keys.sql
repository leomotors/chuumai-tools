-- Custom SQL migration file, put your code below! --

-- Replace plaintext keys with their SHA-256 hex so existing keys keep working.
-- Keys are 32-char nanoids, so the guard only skips rows that are already hashed.
UPDATE "api_key"
SET "api_key" = encode(sha256(convert_to("api_key", 'UTF8')), 'hex')
WHERE "api_key" !~ '^[0-9a-f]{64}$';
