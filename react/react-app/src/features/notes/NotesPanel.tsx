import { appStorage } from "../../storage/manager.ts";
import { keys } from "../../storage/keys.ts";
import { useLayoutEffect, useRef, useState } from "react";
import NoteBox from "./NoteBox";
import { NoteConflict, readNotebook, saveField, saveOrder, type Note } from "./noteStorage";
import LayoutSection from "../../app/LayoutSection";
import { layoutOptions } from "../../app/layoutOptions";

export default function NotesPanel({ active }: { active: boolean }) {
    const [notes, setNotes] = useState(() => readNotebook(appStorage));
    const [warning, setWarning] = useState("");
    const panel = useRef<HTMLDivElement>(null);
    const scrollY = useRef(0);
    const restoring = useRef(false);

    useLayoutEffect(() => {
        scrollY.current = Number(appStorage.getItem(keys.notebookScrollY)) || 0;
    }, []);

    useLayoutEffect(() => {
        const element = panel.current;
        if (!active || !element || !scrollY.current) return;
        const target = scrollY.current;
        restoring.current = true;
        element.scrollTop = target;

        // The theme is applied after mount. A shorter fallback font can clamp
        // scrollTop and fire a scroll event before the saved font is ready.
        const cancel = () => { restoring.current = false; };
        const inputs = ["wheel", "pointerdown", "touchstart", "keydown"];
        inputs.forEach(type => element.addEventListener(type, cancel));
        let disposed = false;
        const frame = requestAnimationFrame(async () => {
            if (disposed || !restoring.current) return;
            element.scrollTop = target;
            await document.fonts.ready;
            if (disposed || !restoring.current) return;
            element.scrollTop = target;
            cancel();
        });
        return () => {
            disposed = true;
            cancelAnimationFrame(frame);
            inputs.forEach(type => element.removeEventListener(type, cancel));
            cancel();
        };
    }, [active]);

    function savePosition() {
        if (restoring.current || !active || !panel.current || panel.current.hidden) return;
        scrollY.current = panel.current.scrollTop;
        try { appStorage.setItem(keys.notebookScrollY, String(scrollY.current)); }
        catch { /* The in-memory position still works across tabs. */ }
    }

    function report(error: unknown) {
        setWarning(error instanceof NoteConflict
            ? "This note or its order changed in another tab. Copy any unsaved edits before reloading."
            : "Changes could not be saved. Copy your notes before leaving this page.");
    }

    function save(next: Note[]) {
        if (!notes) return false;
        try {
            saveOrder(appStorage, notes, next);
            setNotes(next);
            return true;
        } catch (error) {
            report(error);
            return false;
        }
    }

    function update<K extends keyof Omit<Note, "id">>(note: Note, field: K, value: Note[K]) {
        if (!notes) return;
        try {
            saveField(appStorage, note, field, value);
        } catch (error) {
            // Keep the draft in memory even if the editor is collapsed.
            report(error);
        }
        setNotes(notes.map(item => item === note ? { ...note, [field]: value } : item));
    }

    function createNote() {
        if (!notes) return;
        const id = crypto.randomUUID();
        if (!save([...notes, { id, title: "Notes", body: "", state: "visibility", collapsed: false }])) return;
        requestAnimationFrame(() => {
            if (panel.current?.hidden) return;
            const section = document.getElementById("contents-" + id);
            section?.scrollIntoView({ block: "nearest" });
            const title = section?.querySelector("h2");
            title?.focus({ preventScroll: true });
            if (title) window.getSelection()?.selectAllChildren(title);
        });
    }

    return <div id="notes-panel" role="tabpanel" aria-labelledby="notes-tab" hidden={!active}
        className="container" ref={panel} onScroll={savePosition}>
        {!notes && <p role="alert">Could not read your saved notes. The original data is still on this device.</p>}
        {notes?.map(note => <LayoutSection key={note.id} id={note.id} label={note.title.trim() || "Notes"}
            collapsed={note.collapsed} onToggle={() => update(note, "collapsed", !note.collapsed)}>
            <NoteBox id={note.id} note={note} onChange={(field, value) => update(note, field, value)}
                layoutOptions={layoutOptions(notes, note, save, () => save(notes.filter(item => item !== note)))} />
        </LayoutSection>)}
        <section className="add-component-container">
            <button type="button" className="add-component-button" aria-label="Add note"
                onClick={createNote} disabled={!notes}>+</button>
        </section>
        {warning && <p className="notes-save-warning" role="alert">{warning}</p>}
    </div>;
}
