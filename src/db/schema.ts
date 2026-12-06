export const INITIAL_SCHEMA = `
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    balance_paise INTEGER NOT NULL DEFAULT 0 CHECK (balance_paise >= 0),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`;
