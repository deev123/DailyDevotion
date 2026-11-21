/** Follow the spoken text with a continuous, gently adjusted scroll. */
export function followSpeechHighlight(text: HTMLElement, blocked: () => boolean = () => false): () => void {
    let frame = 0;
    let previousTime: number | undefined;
    let speed = 0;
    let remainder = 0;

    const tick = (time: number) => {
        frame = requestAnimationFrame(tick);
        if (blocked() || document.hidden || !text.isConnected) {
            previousTime = undefined;
            speed = 0;
            remainder = 0;
            return;
        }
        const visible = (selector: string) => Array.from(text.querySelectorAll<HTMLElement>(selector))
            .find(element => element.getClientRects().length > 0);
        const target = visible(".speech-sentence-active mark") ?? visible(".speech-sentence-active");
        if (!target) { previousTime = undefined; speed = 0; return; }
        const section = target.closest("section");
        const header = section?.querySelector<HTMLElement>(".passage-header");
        const player = section?.querySelector<HTMLElement>(".player-bar");
        const bibleHeader = target.closest(".bible-reader")?.querySelector<HTMLElement>(".bible-sticky-header");
        const top = bibleHeader ? bibleHeader.getBoundingClientRect().bottom + 12
            : 48 + (header?.offsetHeight ?? 0) + (player && !header?.contains(player) ? player.offsetHeight : 0) + 12;
        const bottom = window.innerHeight - 24;
        const center = (top + bottom) / 2;
        const rect = target.getBoundingClientRect();
        const targetCenter = (rect.top + rect.bottom) / 2;
        const distance = targetCenter - center;
        const dt = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, 0.1);
        previousTime = time;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            if (rect.top < top || rect.bottom > bottom) target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
            speed = 0;
            return;
        }
        if (rect.top < top || rect.bottom > bottom) {
            window.scrollBy({ top: rect.top < top ? rect.top - top : rect.bottom - bottom, behavior: "instant" });
            speed = 0;
            return;
        }
        // Keep moving forward even when the highlight is near the centre. Slow
        // down when it is above centre and speed up as it moves ahead.
        const desiredSpeed = Math.max(4, Math.min(500, 12 + distance * 0.65));
        speed += (desiredSpeed - speed) * (1 - Math.exp(-dt * 2));
        // Accumulate fractions because browsers may round scroll offsets to pixels.
        remainder += speed * dt;
        const pixels = Math.floor(remainder);
        if (pixels) {
            remainder -= pixels;
            window.scrollBy({ top: pixels, behavior: "instant" });
        }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
}
