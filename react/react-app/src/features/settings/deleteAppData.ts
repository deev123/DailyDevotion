import { clearAllAudio } from "../audio/audioStorage";
import { clearAllPdfData } from "../pdf/pdfStorage";
import { appStorageKeys } from "./appStorageKeys";

/** Remove this app's data without clearing unrelated apps on the same origin. */
export async function deleteAppData(): Promise<void> {
    const keys = appStorageKeys(localStorage);
    // Leave local settings untouched if clearing PDF storage fails.
    await clearAllAudio();
    await clearAllPdfData();
    for (const key of keys) localStorage.removeItem(key);
}
