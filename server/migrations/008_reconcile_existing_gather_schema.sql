-- Gather migration 008
-- Reconciles the existing Gather database with the approved schema.
--
-- Preconditions:
--   1. Run only against the existing `gather` database.
--   2. Back up the database first.
--   3. The pre-migration validation queries returned zero invalid rows:
--        - no events with capacity = 0 or ends_at <= starts_at
--        - no invitations with created_at IS NULL
--        - no duplicate pending waitlist offers per participation
--        - no duplicate social links (not modified by this migration)
--        - no cross-identity skill/social visibility overrides
--   4. The waitlisted-participation query returned no rows, or its rows
--      have been checked. Existing waitlisted records are ranked FIFO below.
--
-- IMPORTANT:
--   - This migration has NOT been executed.
--   - Do not rerun it after successful execution; ALTER TABLE statements
--     are intentionally not written as idempotent statements.
--   - MySQL DDL implicitly commits. If a statement fails part-way through,
--     inspect the schema before attempting to continue.

USE `gather`;

-- 1. Match the proposed profile avatar URL length.
ALTER TABLE `profiles`
    MODIFY COLUMN `avatar_url` VARCHAR(500) NULL;

-- 2. Add event-specific waitlist ordering.
ALTER TABLE `participations`
    ADD COLUMN `waitlist_position` INT UNSIGNED NULL AFTER `status`;

-- 3. Backfill existing waitlisted participants in FIFO order.
--    joined_at is the primary ordering field; id breaks ties deterministically.
WITH `ranked_waitlist` AS (
    SELECT
        `id`,
        ROW_NUMBER() OVER (
            PARTITION BY `event_id`
            ORDER BY `joined_at` ASC, `id` ASC
        ) AS `new_waitlist_position`
    FROM `participations`
    WHERE `status` = 'waitlisted'
)
UPDATE `participations` AS p
JOIN `ranked_waitlist` AS rw
    ON rw.`id` = p.`id`
SET p.`waitlist_position` = rw.`new_waitlist_position`;

-- 4. Ensure a waitlist position is unique within an event, and that only
--    waitlisted records have a position.
ALTER TABLE `participations`
    ADD UNIQUE KEY `uq_participations_event_waitlist_position`
        (`event_id`, `waitlist_position`),
    ADD CONSTRAINT `chk_participations_waitlist_position`
        CHECK (
            (`status` = 'waitlisted' AND `waitlist_position` IS NOT NULL)
            OR
            (`status` <> 'waitlisted' AND `waitlist_position` IS NULL)
        );

-- 5. Normalize invitation creation timestamps.
--    The pre-check confirmed no NULL values, but the UPDATE is retained as
--    a defensive data-preparation step.
UPDATE `invitations`
SET `created_at` = CURRENT_TIMESTAMP
WHERE `created_at` IS NULL;

ALTER TABLE `invitations`
    MODIFY COLUMN `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 6. Enforce event capacity and date rules at the database layer.
ALTER TABLE `events`
    ADD CONSTRAINT `chk_events_capacity`
        CHECK (`capacity` > 0),
    ADD CONSTRAINT `chk_events_dates`
        CHECK (`ends_at` > `starts_at`);

-- 7. Prevent more than one pending waitlist offer for the same participation.
--    Historical non-pending offers remain available. Multiple NULL values are
--    permitted in a UNIQUE index, so only pending offers participate in this
--    uniqueness rule.
ALTER TABLE `waitlist_offers`
    ADD COLUMN `pending_participation_id` BIGINT UNSIGNED
        GENERATED ALWAYS AS (
            CASE
                WHEN `status` = 'pending' THEN `participation_id`
                ELSE NULL
            END
        ) VIRTUAL,
    ADD UNIQUE KEY `uq_waitlist_one_pending_offer`
        (`pending_participation_id`);

-- End of migration 008.
