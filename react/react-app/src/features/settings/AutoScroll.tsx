import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";

const SPEED_KEY = "autoScrollSpeed";
const POSITION_KEY = "autoScrollPosition";
type Position = { x: number; y: number };

function readPosition(): Position | null {
    try {
        const value = JSON.parse(localStorage.getItem(POSITION_KEY) ?? "null");
        return value && Number.isFinite(value.x) && Number.isFinite(value.y) ? value : null;
    } catch { return null; }
}
function clamp(position: Position, element: HTMLElement): Position {
    return { x: Math.max(0, Math.min(position.x, window.innerWidth - element.offsetWidth)),
        y: Math.max(0, Math.min(position.y, window.innerHeight - element.offsetHeight)) };
}

export default function AutoScroll({ menuOpen }: { menuOpen: boolean }) {
    const [running, setRunning] = useState(false);
    const [speed, setSpeed] = useState(() => {
        const value = Number(localStorage.getItem(SPEED_KEY));
        return Number.isFinite(value) && value >= 5 && value <= 150 ? value : 30;
    });
    const [position, setPosition] = useState<Position | null>(readPosition);
    const widget = useRef<HTMLDivElement>(null);
    const drag = useRef<{ pointer: number; dx: number; dy: number } | null>(null);

    useEffect(() => {
        const fit = () => setPosition(previous => previous && widget.current ? clamp(previous, widget.current) : previous);
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, []);
    useEffect(() => {
        if (!running || menuOpen) return;
        let frame: number;
        let previous: number | undefined;
        let remainder = 0;
        const tick = (time: number) => {
            frame = requestAnimationFrame(tick);
            if (document.hidden || document.querySelector("dialog:modal")) { previous = undefined; return; }
            if (previous !== undefined) {
                remainder += speed * Math.min((time - previous) / 1000, 0.1);
                const pixels = Math.floor(remainder);
                if (pixels) { remainder -= pixels; window.scrollBy({ top: pixels, behavior: "instant" }); }
            }
            previous = time;
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [running, speed, menuOpen]);

    function move(next: Position) {
        if (!widget.current) return;
        const bounded = clamp(next, widget.current);
        setPosition(bounded);
        localStorage.setItem(POSITION_KEY, JSON.stringify(bounded));
    }
    function startDrag(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0 || !widget.current) return;
        const rect = widget.current.getBoundingClientRect();
        drag.current = { pointer: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    return createPortal(<div ref={widget} className="auto-scroll-widget" role="group" aria-label="Auto scroll"
        style={position ? { left: position.x, top: position.y, right: "auto", bottom: "auto" } : undefined}>
        <div className="auto-scroll-heading">
            <button type="button" className="auto-scroll-drag" aria-label="Move auto scroll controls" title="Drag to move; use arrow keys to move"
                onPointerDown={startDrag} onPointerMove={event => {
                    if (drag.current?.pointer === event.pointerId) move({ x: event.clientX - drag.current.dx, y: event.clientY - drag.current.dy });
                }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
                onKeyDown={event => {
                    const direction: Record<string, Position> = { ArrowLeft: { x: -10, y: 0 }, ArrowRight: { x: 10, y: 0 }, ArrowUp: { x: 0, y: -10 }, ArrowDown: { x: 0, y: 10 } };
                    const delta = direction[event.key];
                    if (!delta || !widget.current) return;
                    event.preventDefault();
                    const rect = widget.current.getBoundingClientRect();
                    move({ x: rect.left + delta.x, y: rect.top + delta.y });
                }}><span className="material-icons" aria-hidden="true">drag_indicator</span><span>Auto scroll</span></button>
            <button type="button" className="auto-scroll-toggle" onClick={() => {
                if (!running) window.dispatchEvent(new Event("auto-scroll-start"));
                setRunning(value => !value);
            }}>{running ? "Stop" : "Start"}</button>
        </div>
        <label className="auto-scroll-speed">Speed <input type="range" min="5" max="150" step="5" value={speed} onChange={event => {
            const value = Number(event.target.value); setSpeed(value); localStorage.setItem(SPEED_KEY, String(value));
        }} /><span>{speed}</span></label>
    </div>, document.body);
}
