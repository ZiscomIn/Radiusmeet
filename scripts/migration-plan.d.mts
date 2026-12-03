export function migrationName(path: string): string;
export function isMigrationFile(path: string): boolean;
export function pendingMigrations(paths: readonly string[], applied: readonly string[]): { name: string; path: string }[];
