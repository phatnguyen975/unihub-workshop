-- Allow null location on DRAFT workshops per workshop-creation-and-draft-management contract.
-- Publishing still enforces non-blank location in application validation.
ALTER TABLE workshops
    ALTER COLUMN location DROP NOT NULL;
