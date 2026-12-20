ALTER TABLE suppliers ADD COLUMN contact_name TEXT;
--> statement-breakpoint
ALTER TABLE suppliers ADD COLUMN contact_email TEXT;
--> statement-breakpoint
ALTER TABLE suppliers ADD COLUMN contact_phone TEXT;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS compliance_reminders (
  document_id TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  days_before INTEGER NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (document_id, expiry_date, days_before),
  FOREIGN KEY(document_id) REFERENCES documents(id)
);
