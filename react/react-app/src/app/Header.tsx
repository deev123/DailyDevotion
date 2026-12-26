import NavigationIcon from "../components/NavigationIcon";
import { useEffect, useRef, useState } from "react"
import SettingsSidebar from "../features/settings/SettingsSidebar.tsx"
import Streak from "../features/streak/Streak.tsx"
import type { ComponentConfig } from "./layoutStorage.ts"

const pages = [
    { id: "bible", label: "Bible", icon: "menu_book" },
    { id: "devotion", label: "Daily", icon: "view_list" },
    { id: "notes", label: "Notes", icon: "edit_note" },
] as const;
export type AppTab = typeof pages[number]["id"];

function Header({ components, activeTab, onTabChange }: {
    components: ComponentConfig[];
    activeTab: AppTab;
    onTabChange: (tab: AppTab) => void;
}) {
    const [hidden, setHidden] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const navigating = useRef(false);
    const tabsRef = useRef<HTMLDivElement>(null);
    const [compactTabs, setCompactTabs] = useState(false);
    const navigationTimer = useRef<number | undefined>(undefined);

    useEffect(() => {
        const tabs = tabsRef.current;
        if (!tabs) return;
        const labels = Array.from(tabs.querySelectorAll<HTMLElement>(".app-tab-label"));
        const observer = new ResizeObserver(() => {
            let width = 0, tooTall = false;
            labels.forEach(label => {
                const button = label.closest("button")!;
                const style = getComputedStyle(button);
                // Use text-mode padding even when icon mode is active.
                const padding = parseFloat(getComputedStyle(tabs).getPropertyValue("--tab-label-padding")) || 12;
                const icon = button.querySelector<SVGElement>(".app-tab-icon")!;
                width += label.scrollWidth + icon.getBoundingClientRect().width + parseFloat(style.columnGap) + padding * 2;
                tooTall ||= label.scrollHeight > button.clientHeight - parseFloat(style.borderBottomWidth || "0");
            });
            setCompactTabs(tooTall || width > tabs.clientWidth);
        });
        observer.observe(tabs);
        labels.forEach(label => observer.observe(label));
        return () => observer.disconnect();
    }, []);

    function keepHeaderVisible() {
        navigating.current = true;
        setHidden(false);
        window.clearTimeout(navigationTimer.current);
        navigationTimer.current = window.setTimeout(() => {
            navigating.current = false;
            setHidden(false);
        }, 200);
    }

    useEffect(() => {
        let previousY = Math.max(0, window.scrollY);
        let direction = 0;
        let distance = 0;

        function onScroll() {
            // Clamp overscroll so bouncing at the bottom doesn't show the header.
            const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            const y = Math.min(maxY, Math.max(0, window.scrollY));
            const delta = y - previousY;
            previousY = y;

            if (navigating.current) {
                keepHeaderVisible();
                distance = 0;
                direction = 0;
                return;
            }
            if (settingsOpen || y <= 48) {
                setHidden(false);
                distance = 0;
                direction = 0;
                return;
            }
            if (delta === 0) return;
            const nextDirection = Math.sign(delta);
            if (nextDirection !== direction) distance = 0;
            direction = nextDirection;
            distance += Math.abs(delta);
            // Ignore tiny direction changes from touch and trackpad scrolling.
            if (distance >= 12) setHidden(direction > 0);
        }

        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [settingsOpen]);

    useEffect(() => () => window.clearTimeout(navigationTimer.current), []);

    return (
        <header className={"top-header" + (hidden && !settingsOpen ? " header-hidden" : "")}>
            <div ref={tabsRef} className={`app-tabs${compactTabs ? " app-tabs-compact" : ""}`} role="tablist" aria-label="App pages">
                {pages.map(({ id: tab, label, icon }, index) => <button key={tab} type="button" role="tab"
                    aria-label={label} title={label}
                    id={`${tab}-tab`} aria-controls={`${tab}-panel`} aria-selected={activeTab === tab}
                    tabIndex={activeTab === tab ? 0 : -1} onClick={() => { keepHeaderVisible(); onTabChange(tab); }}
                    onKeyDown={event => {
                        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                        event.preventDefault();
                        const step = event.key === "ArrowRight" ? 1 : -1;
                        const next = pages[event.key === "Home" ? 0 : event.key === "End" ? pages.length - 1
                            : (index + step + pages.length) % pages.length].id;
                        keepHeaderVisible(); onTabChange(next);
                        document.getElementById(`${next}-tab`)?.focus({ preventScroll: true });
                    }}>
                    <NavigationIcon className="app-tab-icon" name={icon} />
                    <span className="app-tab-label" aria-hidden="true">{label}</span>
                </button>)}
            </div>
            <Streak />
            <SettingsSidebar onOpenChange={setSettingsOpen} onNavigate={() => { onTabChange("devotion"); keepHeaderVisible(); }} components={components} />
        </header>
    );
}

export default Header
