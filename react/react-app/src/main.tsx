import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./app/App.tsx"
import { appStorage } from "./storage/manager.ts"

async function start() {
    const root = createRoot(document.getElementById("root")!);
    try {
        // Serialize first launches in separate tabs before any component can write.
        if (navigator.locks) await navigator.locks.request("dd:storage", () => appStorage.initialize());
        else appStorage.initialize();
    } catch (error) {
        console.error("Daily Devotion storage startup failed", error);
        root.render(<main role="alert">
            <h1>Could not open your saved data</h1>
            <p>Close other Daily Devotion tabs, check available storage and retry with the latest version.
                Keep your browser data intact.</p>
            <button onClick={() => window.location.reload()}>Retry</button>
        </main>);
        return;
    }
    root.render(<StrictMode><App /></StrictMode>);
}

void start();
