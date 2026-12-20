CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, email TEXT, role TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS suppliers (id TEXT PRIMARY KEY, name TEXT NOT NULL, country TEXT, service TEXT, source_folder TEXT, updated_at TEXT);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, supplier_id TEXT NOT NULL, name TEXT NOT NULL, file_type TEXT, source_url TEXT, modified_at TEXT, expiry_date TEXT, FOREIGN KEY(supplier_id) REFERENCES suppliers(id));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS login_attempts (username TEXT NOT NULL, attempted_at INTEGER NOT NULL);
