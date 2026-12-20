/**
 * Hilfsfunktionen zum Herunterladen und Teilen von Dateien und Texten.
 * Auf Handys öffnet „Teilen“ das System-Menü (z. B. Google Drive, Dateien, Messenger).
 */

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Etwas warten, damit der Download sicher gestartet ist
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function canShareFile(file: File): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

export function canShareText(): boolean {
  return typeof navigator.share === 'function';
}

/** Teilt eine Datei. Gibt false zurück, wenn der Nutzer abbricht. */
export async function shareFile(file: File, title: string): Promise<boolean> {
  try {
    await navigator.share({ files: [file], title });
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return false;
    throw e;
  }
}

/** Teilt einen Text. Gibt false zurück, wenn der Nutzer abbricht. */
export async function shareText(text: string, title: string): Promise<boolean> {
  try {
    await navigator.share({ text, title });
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return false;
    throw e;
  }
}

/** Kopiert Text in die Zwischenablage. Gibt false zurück, wenn der Browser es nicht erlaubt. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Rückfall für Browser/Umgebungen ohne Clipboard-API-Berechtigung
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}
