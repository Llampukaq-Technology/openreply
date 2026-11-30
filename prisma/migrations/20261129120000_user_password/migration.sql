-- Optional password sign-in. Null means the user has not created a password
-- yet and signs in with a magic link only.
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;
