import type { MenuOption } from "../components/Menu";

export function layoutOptions<T extends { id: string }>(
    items: T[], item: T, save: (items: T[]) => void, remove: () => void,
): MenuOption[] {
    function move(direction: number) {
        const index = items.indexOf(item);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= items.length) return;
        const next = [...items];
        [next[index], next[target]] = [next[target], next[index]];
        save(next);
    }

    return [
        { label: "Move Up", action: () => move(-1) },
        { label: "Move Down", action: () => move(1) },
        { label: "Delete", action: remove },
    ];
}
