import { useLayoutEffect, useRef, useState } from "react";
import NoteBox, { type NoteContent } from "./NoteBox";
import LayoutSection from "../../app/LayoutSection";
import { layoutOptions } from "../../app/layoutOptions";

type Note = NoteContent & { id: string; collapsed: boolean };

function loadNotes(raw: string | null): Note[] | null {
    try {
        const notes = JSON.parse(raw ?? "[]");
        if (!Array.isArray(notes) || !notes.every(note => note && typeof note.id === "string"
            && typeof note.title === "string" && typeof note.body === "string"
            && typeof note.collapsed === "boolean")) return null;
        return notes;
    } catch { return null; }
}

export default function NotesPanel({ active }: { active: boolean }) {
    const [saved, setSaved] = useState(() => localStorage.getItem("notebook"));
    const [notes, setNotes] = useState(() => loadNotes(saved));
    const [warning, setWarning] = useState("");
    const panel = useRef<HTMLDivElement>(null);
    const scrollY = useRef(0);
    const restoring = useRef(false);

    useLayoutEffect(() => {
        scrollY.current = Number(localStorage.getItem("notebookScrollY")) || 0;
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
        try { localStorage.setItem("notebookScrollY", String(scrollY.current)); }
        catch { /* The in-memory position still works across tabs. */ }
    }

    function save(next: Note[]) {
        setNotes(next);
        try {
            if (localStorage.getItem("notebook") !== saved) {
                setWarning("Notes changed in another tab. This draft is unsaved. Copy your edits before reloading.");
                return;
            }
            const raw = JSON.stringify(next);
            localStorage.setItem("notebook", raw);
            setSaved(raw);
            setWarning("");
        } catch { setWarning("Changes could not be saved. Copy your notes before leaving this page."); }
    }

    function update(note: Note, changes: Partial<Note>) {
        if (notes) save(notes.map(item => item === note ? { ...note, ...changes } : item));
    }

    function createNote() {
        if (!notes) return;
        const id = crypto.randomUUID();
        save([...notes, { id, title: "Notes", body: "", collapsed: false }]);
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
            collapsed={note.collapsed} onToggle={() => update(note, { collapsed: !note.collapsed })}>
            <NoteBox id={note.id} note={note} onChange={changes => update(note, changes)}
                layoutOptions={layoutOptions(notes, note, save, () => save(notes.filter(item => item !== note)))} />
        </LayoutSection>)}
        <section className="add-component-container">
            <button type="button" className="add-component-button" aria-label="Add note"
                onClick={createNote} disabled={!notes}>+</button>
        </section>
        {warning && <p className="notes-save-warning" role="alert">{warning}</p>}
    </div>;
}
