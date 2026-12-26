// These names are persisted. Change existing paths only through a migration.
export const schemaKey = "dd:meta:schemaVersion";
export const keys = {
    activeAppTab: "dd:navigation:activeTab",
    componentsConfig: "dd:layout:daily:components",
    collapsedLayoutSections: "dd:layout:daily:collapsed",
    devotionScrollY: "dd:layout:daily:scrollY",
    notebookOrder: "dd:layout:notes:order",
    notebookScrollY: "dd:layout:notes:scrollY",
    lookupBibleState: "dd:bible:state",
    streak: "dd:streak:record",
    defaultBibleVersion: "dd:settings:bible:version",
    defaultSpeechVoice: "dd:settings:speech:voice",
    autoScrollEnabled: "dd:settings:autoScroll:enabled",
    autoScrollSpeed: "dd:settings:autoScroll:speed",
    autoScrollPosition: "dd:settings:autoScroll:position",
    themeBackground: "dd:settings:theme:background",
    themeText: "dd:settings:theme:text",
    themePreset: "dd:settings:theme:preset",
    themeCustomBackground: "dd:settings:theme:customBackground",
    themeCustomText: "dd:settings:theme:customText",
    themeFont: "dd:settings:font:family",
    themeFontSize: "dd:settings:font:size",
    themeLetterSpacing: "dd:settings:font:letterSpacing",
} as const;

export const fields = {
    title: "note", text: "note", state: "note", collapsed: "note",
    index: "reader", version: "reader", voice: "reader", speechRate: "reader",
    speechPosition: "reader", speechFollow: "reader", speechContinue: "reader",
    videoPositions: "video", videoPlaylist: "video", customVideos: "video", customVideoIndex: "video",
    pdfSections: "pdf", audioRate: "audio", flashcard: "flashcard",
    tune: "psalter", tuneSpeed: "psalter", catechism: "catechism",
} as const;

export type Field = keyof typeof fields;
export type AppKey = `dd:${string}`;
export function componentKey(id: string, field: Field): AppKey {
    return `dd:${fields[field]}:${encodeURIComponent(id)}:${field}`;
}
export function catechismIndex(id: string, file: string): AppKey {
    return `dd:catechism:${encodeURIComponent(id)}:index:${encodeURIComponent(file)}`;
}
export function bibleCacheKey(name: string): AppKey {
    return `dd:cache:bible:${name}`;
}
