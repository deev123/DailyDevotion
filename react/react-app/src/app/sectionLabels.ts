import { appStorage } from "../storage/manager.ts";
import { keys, componentKey } from "../storage/keys.ts";
import type { ComponentConfig } from "./layoutStorage";

export function sectionLabel(component: ComponentConfig, title?: string): string {
    if (component.type === "catechism") return "Catechism";
    const media = component.type === "videoPlaylist" || component.type === "audioPlayer" || component.type === "pdfReader";
    if (title && (!media || title.length <= 36)) return title;
    if (component.type === "passage2") return component.list.replace(/\.txt$/i, "").replace(/[_-]+/g, " ");
    return { notebox: "Notes", videoPlaylist: "Video playlist", psalter: "Psalter", pdfReader: "PDF reader", audioPlayer: "Audio player", verseGame: "Verse Finder Game", verseFlashcard: "Verse flashcard" }[component.type];
}

// Read the full picker title, even when its visible text has been abbreviated.
export function currentSectionTitle(component: ComponentConfig): string {
    if (component.type === "catechism") return "Catechism";
    const section = document.getElementById(`contents-${component.id}`);
    if (!section) return "";
    const collapsed = section.querySelector('.layout-section-toggle[aria-expanded="false"] span');
    if (collapsed) return collapsed.textContent?.trim() ?? "";
    switch (component.type) {
        case "notebox":
            return section.querySelector(".notes-header h2")?.textContent?.trim() ?? "";
        case "pdfReader": {
            const title = section.querySelector(".pdf-title-button")?.textContent?.trim();
            return title && title !== "Choose a PDF" ? title : "";
        }
        case "audioPlayer":
            return section.querySelector(".audio-track-selected")?.firstChild?.textContent?.trim() ?? "";
        case "verseFlashcard":
            return section.querySelector(".verse-flashcard-reference")?.textContent?.trim() ?? "";
        default: {
            const label = section.querySelector(".passage-header .title-select > .overflow-label")
                ?.getAttribute("title")?.trim();
            return label && !label.startsWith("Select ") ? label : "";
        }
    }
}

export function readCollapsedSections(): Map<string, string> {
    try {
        const saved = JSON.parse(appStorage.getItem(keys.collapsedLayoutSections) ?? "{}");
        // Earlier versions stored just the IDs.
        if (Array.isArray(saved)) return new Map(saved.filter(id => typeof id === "string").map(id => [id, ""]));
        if (saved && typeof saved === "object") {
            return new Map(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
        }
    } catch { /* Ignore malformed layout preferences. */ }
    return new Map();
}

// Recover older collapsed sections without mounting their readers or players.
export async function savedSectionTitle(component: ComponentConfig): Promise<string> {
    const { id } = component;
    if (component.type === "notebox") {
        const template = document.createElement("template");
        template.innerHTML = appStorage.getItem(componentKey(id, "title")) ?? "";
        return template.content.textContent?.trim() ?? "";
    }
    const index = Number(appStorage.getItem(componentKey(id, "index")) ?? 0);
    if (component.type === "psalter" && index >= 0 && index < 150) return `Psalm ${index + 1}`;
    if (component.type !== "passage2") return "";
    const response = await fetch(import.meta.env.BASE_URL + component.list);
    if (!response.ok || response.headers.get("content-type")?.includes("text/html")) return "";
    const entries = (await response.text()).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    return entries[index] ?? entries[0] ?? "";
}
