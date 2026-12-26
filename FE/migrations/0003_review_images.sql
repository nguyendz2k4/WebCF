ALTER TABLE [ProductReview]
ADD COLUMN [ImagesJson] TEXT NOT NULL DEFAULT '[]'
CHECK (json_valid([ImagesJson]) AND json_type([ImagesJson]) = 'array');
