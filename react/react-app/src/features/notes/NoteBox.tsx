import NavigationIcon from "../../components/NavigationIcon";
import Menu, { type MenuOption } from "../../components/Menu.tsx"
import { useLayoutEffect, useRef, useState } from "react"

const states = {
    visible: "visibility",
    hidden: "visibility_off",
    locked: "lock"
};

export type NoteContent = { title: string; body: string; state?: string };

type NoteBoxProps = {
    layoutOptions: MenuOption[];
    id: string;
    note?: NoteContent;
    onChange?: (changes: Partial<NoteContent>) => void;
};

function NoteBox({ layoutOptions, id, note, onChange }: NoteBoxProps) {
    const titleRef = useRef<HTMLHeadingElement>(null);
    const textRef = useRef<HTMLDivElement>(null);
    const [state, setState] = useState(() => (note ? note.state : localStorage.getItem(id + "_state")) || states.visible);
    const initial = useRef(note);
    const editable = state !== states.visible ? false : note ? "plaintext-only" : true;

    // Seed the editor only on mount. Replacing its contents while typing moves the caret.
    useLayoutEffect(() => {
        const title = titleRef.current;
        const text = textRef.current;
        if (!title || !text) return;
        if (initial.current) {
            title.textContent = initial.current.title;
            text.textContent = initial.current.body;
        } else {
            // Daily widgets store formatted HTML. Notebook entries are plain text.
            title.innerHTML = localStorage.getItem(id + "_title") || "Notes";
            text.innerHTML = localStorage.getItem(id + "_text") || "<br>";
        }
    }, [id]);

    function cycleState() {
        const next = state === states.visible ? states.locked : state === states.locked ? states.hidden : states.visible;
        setState(next);
        if (onChange) onChange({ state: next });
        else localStorage.setItem(id + "_state", next);
    }

    return <section>
        <div className="notes-container">
            <div className="notes-header">
                <h2 ref={titleRef} contentEditable={editable} onInput={event => {
                    if (onChange) onChange({ title: event.currentTarget.innerText });
                    else localStorage.setItem(id + "_title", event.currentTarget.innerHTML);
                }} onKeyDown={event => {
                    if (!note || event.key !== "Enter" || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    textRef.current?.focus();
                }} />
                <div className="notes-header-buttons">
                    <button className="icon-button notes-edit-button" onClick={cycleState}
                        aria-label={state === states.visible ? "Lock note" : state === states.locked ? "Hide note" : "Show note"}>
                        <NavigationIcon name={state === states.locked ? "lock" : state === states.hidden ? "visibility_off" : "visibility"} />
                    </button>
                    <Menu options={layoutOptions}>
                        <button className="dots-button">⋮</button>
                    </Menu>
                </div>
            </div>
            <div ref={textRef} className={"notes-content" + (state === states.hidden ? " hide-text" : "")}
                contentEditable={editable} onInput={event => {
                    if (onChange) onChange({ body: event.currentTarget.innerText });
                    else localStorage.setItem(id + "_text", event.currentTarget.innerHTML);
                }} />
        </div>
    </section>;
}

export default NoteBox
