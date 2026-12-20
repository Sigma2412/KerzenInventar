import { DomainError } from '../../domain/tree';

/** Fehlermeldung für die Anzeige im Formular */
export function errorMessage(error: unknown): string {
  if (error instanceof DomainError) return error.message;
  return `Unerwarteter Fehler: ${String(error)}`;
}
