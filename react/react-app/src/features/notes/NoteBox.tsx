import { appStorage } from "../../storage/manager.ts";
import NavigationIcon from "../../components/NavigationIcon";
import Menu, { type MenuOption } from "../../components/Menu.tsx"
import { useLayoutEffect, useRef, useState } from "react"

import { noteKeys, type NoteContent } from "./noteStorage";

const states = {
    visible: "visibility",
    hidden: "visibility_off",
    locked: "lock"
};

type NoteBoxProps = {
    layoutOptions: MenuOption[];
    id: string;
    note?: NoteContent;
    onChange?: (field: keyof NoteContent, value: string) => void;
};

function NoteBox({ layoutOptions, id, note, onChange }: NoteBoxProps) {
    const titleRef = useRef<HTMLHeadingElement>(null);
    const textRef = useRef<HTMLDivElement>(null);
    const [state, setState] = useState(() => (note ? note.state : appStorage.getItem(noteKeys(id).state)) || states.visible);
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
            title.innerHTML = appStorage.getItem(noteKeys(id).title) || "Notes";
            text.innerHTML = appStorage.getItem(noteKeys(id).body) || "<br>";
        }
    }, [id]);

    function cycleState() {
        const next = state === states.visible ? states.locked : state === states.locked ? states.hidden : states.visible;
        setState(next);
        if (onChange) onChange("state", next);
        else appStorage.setItem(noteKeys(id).state, next);
    }

    return <section>
        <div className="notes-container">
            <div className="notes-header">
                <h2 ref={titleRef} contentEditable={editable} onInput={event => {
                    if (onChange) onChange("title", event.currentTarget.innerText);
                    else appStorage.setItem(noteKeys(id).title, event.currentTarget.innerHTML);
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
                    if (onChange) onChange("body", event.currentTarget.innerText);
                    else appStorage.setItem(noteKeys(id).body, event.currentTarget.innerHTML);
                }} />
        </div>
    </section>;
}

export default NoteBox
