// Global stylesheet side-effect import (web-only at runtime; no-op on native).
declare module '*.css';

// Drizzle migration files are imported as strings via babel-plugin-inline-import.
declare module '*.sql' {
  const content: string;
  export default content;
}

// The generated migrations bundle (drizzle/migrations.js) has no types.
declare module '*/drizzle/migrations' {
  const value: {
    journal: { entries: { idx: number; tag: string }[] };
    migrations: Record<string, string>;
  };
  export default value;
}
