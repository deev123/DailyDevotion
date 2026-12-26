// These controls must remain legible even when the remote icon font is offline.
const icons = {
    menu_book: "M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20",
    view_list: "M4 6H5M9 6H20M4 12H5M9 12H20M4 18H5M9 18H20",
    edit_note: "M3 5H17M3 10H12M3 15H8M11 21L12 17L20 9L23 12L15 20Z",
    menu: "M3 6H21M3 12H21M3 18H21",
    close: "M5 5L19 19M5 19L19 5",
    expand_more: "M6 9L12 15L18 9",
    expand_less: "M6 15L12 9L18 15",
    visibility: "M2 12Q12 -2 22 12Q12 26 2 12ZM9 12A3 3 0 1 0 15 12A3 3 0 1 0 9 12",
    visibility_off: "M3 3L21 21M6 8L2 12Q8 20 15 18M10 5Q17 4 22 12L19 16",
    lock: "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17",
};

export default function NavigationIcon({ name, className }: { name: keyof typeof icons; className?: string }) {
    return <svg aria-hidden="true" className={className} width="24" height="24" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={icons[name]} />
    </svg>;
}
