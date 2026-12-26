import { clearAllAudio } from "../audio/audioStorage";
import { clearAllPdfData } from "../pdf/pdfStorage";
import { appStorage } from "../../storage/manager";

/** Remove this app's data without clearing unrelated apps on the same origin. */
export async function deleteAppData(): Promise<void> {
    // Leave local settings untouched if clearing PDF storage fails.
    await clearAllAudio();
    await clearAllPdfData();
    appStorage.reset();
}
