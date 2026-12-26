import { appStorage } from "../../storage/manager.ts";
import { keys } from "../../storage/keys.ts";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { usePlaybackWakeLock } from "../usePlaybackWakeLock";

const SPEED_KEY = keys.autoScrollSpeed;
const POSITION_KEY = keys.autoScrollPosition;
const MIN_SPEED = 5;
const MAX_SPEED = 150;
const SESSION_DURATION_MS = 60 * 60 * 1000;
type Position = { x: number; y: number };

function readPosition(): Position | null {
    try {
        const value = JSON.parse(appStorage.getItem(POSITION_KEY) ?? "null");
        return value && Number.isFinite(value.x) && Number.isFinite(value.y) ? value : null;
    } catch { return null; }
}
function clamp(position: Position, element: HTMLElement): Position {
    return { x: Math.max(0, Math.min(position.x, window.innerWidth - element.offsetWidth)),
        y: Math.max(0, Math.min(position.y, window.innerHeight - element.offsetHeight)) };
}

export default function AutoScroll({ menuOpen }: { menuOpen: boolean }) {
    const [stopAt, setStopAt] = useState<number | null>(null);
    const running = stopAt !== null;
    const [speed, setSpeed] = useState(() => {
        const value = Number(appStorage.getItem(SPEED_KEY));
        return Number.isFinite(value) && value >= MIN_SPEED && value <= MAX_SPEED ? Math.round(value) : 30;
    });
    const currentSpeed = useRef(speed);
    const repeatTimer = useRef<number | undefined>(undefined);
    const repeated = useRef(false);
    const [position, setPosition] = useState<Position | null>(readPosition);
    const widget = useRef<HTMLDivElement>(null);
    const drag = useRef<{ pointer: number; dx: number; dy: number } | null>(null);

    usePlaybackWakeLock(running);

    useEffect(() => {
        const fit = () => setPosition(previous => previous && widget.current ? clamp(previous, widget.current) : previous);
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, []);
    useEffect(() => {
        if (stopAt === null) return;
        const timer = window.setTimeout(() => setStopAt(null), Math.max(0, stopAt - Date.now()));
        return () => window.clearTimeout(timer);
    }, [stopAt]);
    useEffect(() => () => window.clearTimeout(repeatTimer.current), []);
    useEffect(() => {
        if (stopAt === null || menuOpen) return;
        let frame: number;
        let previous: number | undefined;
        let remainder = 0;
        const tick = (time: number) => {
            if (Date.now() >= stopAt) {
                setStopAt(null);
                return;
            }
            frame = requestAnimationFrame(tick);
            if (document.hidden || document.querySelector("dialog:modal")) { previous = undefined; return; }
            if (previous !== undefined) {
                remainder += currentSpeed.current * Math.min((time - previous) / 1000, 0.1);
                const pixels = Math.floor(remainder);
                if (pixels) {
                    remainder -= pixels;
                    if (window.dispatchEvent(new Event("auto-scroll-step", { cancelable: true }))) {
                        window.scrollBy({ top: pixels, behavior: "instant" });
                    }
                }
            }
            previous = time;
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [stopAt, menuOpen]);

    function changeSpeed(direction: number) {
        const next = Math.min(MAX_SPEED, Math.max(MIN_SPEED, currentSpeed.current + direction));
        if (next === currentSpeed.current) return false;
        currentSpeed.current = next;
        setSpeed(next);
        appStorage.setItem(SPEED_KEY, String(next));
        return true;
    }

    function stopRepeating() {
        window.clearTimeout(repeatTimer.current);
    }

    function startRepeating(event: PointerEvent<HTMLButtonElement>, direction: number) {
        if (event.button !== 0 || !event.isPrimary) return;
        stopRepeating();
        repeated.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        const startedAt = event.timeStamp;
        const repeat = () => {
            repeated.current = true;
            if (!changeSpeed(direction)) return;
            const delay = Math.max(60, 250 - (performance.now() - startedAt - 450) * 0.08);
            repeatTimer.current = window.setTimeout(repeat, delay);
        };
        repeatTimer.current = window.setTimeout(repeat, 450);
    }

    function speedButton(direction: number) {
        const decrease = direction < 0;
        return <button type="button" aria-label={decrease ? "Decrease scroll speed" : "Increase scroll speed"}
            aria-disabled={speed === (decrease ? MIN_SPEED : MAX_SPEED)}
            onPointerDown={event => startRepeating(event, direction)} onPointerUp={stopRepeating}
            onPointerCancel={stopRepeating} onLostPointerCapture={stopRepeating}
            onClick={event => {
                if (event.detail === 0 || !repeated.current) changeSpeed(direction);
                repeated.current = false;
            }}>{decrease ? "−" : "+"}</button>;
    }

    function move(next: Position) {
        if (!widget.current) return;
        const bounded = clamp(next, widget.current);
        setPosition(bounded);
        appStorage.setItem(POSITION_KEY, JSON.stringify(bounded));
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
                setStopAt(running ? null : Date.now() + SESSION_DURATION_MS);
            }}>{running ? "Stop" : "Start"}</button>
        </div>
        <div className="auto-scroll-speed" role="group" aria-label="Scroll speed">
            <span>Speed</span>
            {speedButton(-1)}
            <output aria-label="Current scroll speed">{speed}</output>
            {speedButton(1)}
        </div>
    </div>, document.body);
}
