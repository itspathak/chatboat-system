-- Separate AI assistant conversations from human expert conversations.
-- Existing conversations are preserved. Only conversations that show a real
-- handoff/expert marker (or were already being handled by an expert) are
-- classified as expert; plain AI Q&A history stays classified as AI.

ALTER TABLE `Conversation`
  ADD COLUMN `conversationType` ENUM('ai', 'expert') NOT NULL DEFAULT 'ai';

UPDATE `Conversation` AS c
SET c.conversationType = 'expert'
WHERE c.status = 'in_progress'
   OR EXISTS (
     SELECT 1
     FROM `Message` AS m
     WHERE m.conversationId = c.id
       AND (
         JSON_UNQUOTE(JSON_EXTRACT(m.sources, '$.handoff')) = 'true'
         OR JSON_UNQUOTE(JSON_EXTRACT(m.sources, '$.expert')) = 'true'
       )
   );

-- The old unique key prevented an AI conversation and an expert conversation
-- from existing for the same visitor. Replace it with a type-aware key.
DROP INDEX `Conversation_chatbotId_visitorSessionId_key` ON `Conversation`;

CREATE UNIQUE INDEX `Conversation_chatbotId_visitorSessionId_conversationType_key`
  ON `Conversation`(`chatbotId`, `visitorSessionId`, `conversationType`);

CREATE INDEX `Conversation_chatbotId_conversationType_lastMessageAt_idx`
  ON `Conversation`(`chatbotId`, `conversationType`, `lastMessageAt`);

-- Existing indexes from the original schema are retained.
