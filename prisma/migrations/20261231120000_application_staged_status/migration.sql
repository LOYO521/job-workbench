-- Replace the generic rejection status with stage-specific outcomes.
UPDATE "Application" SET "status" = 'RESUME_REJECTED' WHERE "status" = 'REJECTED';
