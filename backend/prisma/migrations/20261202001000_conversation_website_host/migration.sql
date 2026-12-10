-- Existing conversations have no recorded website and retain a NULL host.
ALTER TABLE Conversation ADD COLUMN websiteHost VARCHAR(255) NULL;
