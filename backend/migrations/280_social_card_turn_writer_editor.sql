-- Widen who may be stored on a review line.
-- 277 added writer and allowed only the doctor. This file does not add the column again.
-- The value is the role, never a name or an email. Do not log the message.

ALTER TABLE social_card_turns
  DROP CONSTRAINT IF EXISTS social_card_turns_writer;

ALTER TABLE social_card_turns
  ADD CONSTRAINT social_card_turns_writer CHECK (writer IN ('doctor', 'editor'));

COMMENT ON COLUMN social_card_turns.writer IS
  'Who wrote the review line: doctor or editor. A missing value reads as the doctor. Do not log the message.';
