import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ConfirmContext, type Confirm, type ConfirmOptions } from "../hooks/use-confirm";

export function ConfirmProvider({ children }: { children: ReactNode }) {
    const [options, setOptions] = useState<ConfirmOptions | null>(null);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

    const settle = useCallback((confirmed: boolean) => {
        resolveRef.current?.(confirmed);
        resolveRef.current = null;
        setOptions(null);
    }, []);

    const confirm = useCallback<Confirm>((next) => {
        // Only one question at a time: a newer one cancels the one it replaces.
        resolveRef.current?.(false);
        return new Promise((resolve) => {
            resolveRef.current = resolve;
            setOptions(next);
        });
    }, []);

    // A native modal dialog traps focus, closes on Escape and gives focus back by itself.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!options || !dialog) return;
        dialog.showModal();
        return () => dialog.close();
    }, [options]);

    return (
        <ConfirmContext value={confirm}>
            {children}
            {options && (
                <dialog
                    ref={dialogRef}
                    role="alertdialog"
                    aria-labelledby="confirm-title"
                    aria-describedby="confirm-description"
                    onCancel={(event) => {
                        event.preventDefault();
                        settle(false);
                    }}
                    onClick={(event) => {
                        // The dialog itself is only clicked directly outside its content, on the backdrop.
                        if (event.target === event.currentTarget) settle(false);
                    }}
                    className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl backdrop:bg-black/70"
                >
                    <div className="space-y-6 p-6">
                        <div className="space-y-2">
                            <h2 id="confirm-title" className="space-grotesk text-xl font-semibold break-words">{options.title}</h2>
                            <p id="confirm-description" className="text-sm leading-6 text-slate-300 break-words">{options.description}</p>
                        </div>
                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                autoFocus
                                onClick={() => settle(false)}
                                className="cursor-pointer rounded-full border border-slate-600 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                            >
                                {options.cancelLabel ?? "Cancel"}
                            </button>
                            <button
                                type="button"
                                onClick={() => settle(true)}
                                className="cursor-pointer rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                            >
                                {options.confirmLabel}
                            </button>
                        </div>
                    </div>
                </dialog>
            )}
        </ConfirmContext>
    );
}
