import NavigationIcon from "../components/NavigationIcon";
import type { ReactNode } from "react";

type SectionProps = {
    id: string;
    label: string;
    collapsed: boolean;
    onToggle: () => void;
    children: ReactNode;
};

export default function LayoutSection({ id, label, collapsed, onToggle, children }: SectionProps) {
    return <div className="layout-section" id={`contents-${id}`} role="region" aria-label={label} tabIndex={-1}>
        <button type="button" className="layout-section-toggle" aria-expanded={!collapsed}
            aria-controls={`${id}-layout-content`} onClick={onToggle}>
            <span>{label}</span><NavigationIcon name={collapsed ? "expand_more" : "expand_less"} />
        </button>
        <div id={`${id}-layout-content`} className="layout-section-content" hidden={collapsed}>{!collapsed && children}</div>
    </div>;
}
