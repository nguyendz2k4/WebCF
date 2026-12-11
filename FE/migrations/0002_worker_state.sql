-- A failed revision check aborts the entire D1 batch, including its business writes.
CREATE TABLE BusinessRevision (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL CONSTRAINT stale_business_revision CHECK (revision >= 0)
);
INSERT INTO BusinessRevision (id, revision) VALUES (1, 0);
CREATE TABLE UploadQuota (
  userId TEXT PRIMARY KEY REFERENCES AppUser(Id) ON DELETE CASCADE,
  started INTEGER NOT NULL,
  count INTEGER NOT NULL
);
