import { useRef, useState } from "react";
import { primaryButton, quietButton } from "../lib/button-styles";
import { ModalDialog } from "./modal-dialog";

export function ShareDialog({ shareId, onChange, onClose }: {
    shareId?: string;
    onChange: (shared: boolean) => Promise<void>;
    onClose: () => void;
}) {
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const link = shareId && `${window.location.origin}/g/${shareId}`;

    const change = async (shared: boolean) => {
        setIsBusy(true);
        setError("");
        setCopied(false);
        try {
            await onChange(shared);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Check your connection and try again.");
        } finally {
            setIsBusy(false);
        }
    };

    const copy = async () => {
        inputRef.current?.select();
        try {
            await navigator.clipboard.writeText(link!);
            setCopied(true);
        } catch {
            setError("Your browser blocked copying. The link is selected, so you can copy it yourself.");
        }
    };

    return (
        <ModalDialog title="Share this graph" onClose={onClose}>
            <p className="text-sm leading-6 text-slate-300">
                {link
                    ? "Anyone with this link can view the graph, without logging in. They always see your latest version and can't change it."
                    : "Create a public link that anyone can open without logging in. Your name and your other graphs stay private."}
            </p>
            {link && (
                <div className="flex flex-col gap-3 sm:flex-row">
                    <input
                        ref={inputRef}
                        readOnly
                        value={link}
                        aria-label="Public link"
                        onFocus={(event) => event.target.select()}
                        className="min-w-0 flex-1 rounded-full border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-cyan-400"
                    />
                    <button type="button" onClick={copy} className={primaryButton}>{copied ? "Copied" : "Copy link"}</button>
                </div>
            )}
            <p role="status" className="sr-only">{copied && "Link copied"}</p>
            <p role="alert" className="text-sm text-red-300 empty:hidden">{error}</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
                {link && (
                    <button type="button" onClick={() => change(false)} disabled={isBusy} className="cursor-pointer rounded-full px-3 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/10 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-60 sm:mr-auto">
                        {isBusy ? "Turning off…" : "Turn off link"}
                    </button>
                )}
                <button type="button" onClick={onClose} className={quietButton}>{link ? "Done" : "Cancel"}</button>
                {!link && (
                    <button type="button" onClick={() => change(true)} disabled={isBusy} className={primaryButton}>
                        {isBusy ? "Creating…" : "Create link"}
                    </button>
                )}
            </div>
        </ModalDialog>
    );
}
