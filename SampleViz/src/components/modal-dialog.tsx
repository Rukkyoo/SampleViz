import { useEffect, useRef, type ReactNode } from "react";

// A native modal dialog: it traps focus, closes on Escape and gives focus back by itself.
export function ModalDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="modal-dialog-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl backdrop:bg-black/70"
        >
            <div className="space-y-5 p-6">
                <h2 id="modal-dialog-title" className="space-grotesk text-xl font-semibold wrap-anywhere">{title}</h2>
                {children}
            </div>
        </dialog>
    );
}
