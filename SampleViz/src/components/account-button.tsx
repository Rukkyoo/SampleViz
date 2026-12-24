import { useState } from "react";
import { authClient, logIn } from "../lib/auth-client";
import { getDraft, setDraft } from "../lib/draft";
import { useConfirm } from "../hooks/use-confirm";
import { toast } from "../hooks/use-toast";

const buttonClass =
    "cursor-pointer whitespace-nowrap rounded-full border border-slate-600 px-2.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-400 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-60 sm:px-4";

export function AccountButton() {
    const { data: session, isPending } = authClient.useSession();
    const [isBusy, setIsBusy] = useState(false);
    const confirm = useConfirm();

    const handleLogIn = async () => {
        setIsBusy(true);
        await logIn();
        setIsBusy(false);
    };

    const handleLogOut = async () => {
        if (getDraft()) {
            const confirmed = await confirm({
                title: "Log out and lose your unsaved graph?",
                description: "Your latest graph hasn't been saved to your account yet. Logging out deletes it.",
                confirmLabel: "Log out",
                cancelLabel: "Stay logged in",
            });
            if (!confirmed) return;
        }
        setIsBusy(true);
        const { error } = await authClient.signOut().catch(() => ({ error: true }));
        setIsBusy(false);
        if (error) {
            toast.destructive({ title: "Couldn't log you out", description: "Check your connection and try again." });
            return;
        }
        setDraft(null);
    };

    // Hold the space while checking, so the menu doesn't jump and nobody sees the wrong button.
    if (isPending) return <span className={`${buttonClass} invisible`} aria-hidden="true">Log in</span>;

    if (!session) {
        return (
            <button type="button" onClick={handleLogIn} disabled={isBusy} className={buttonClass}>
                Log in
            </button>
        );
    }

    return (
        <div className="flex items-center gap-2">
            {session.user.image && (
                <img
                    src={session.user.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="hidden h-8 w-8 rounded-full border border-slate-700 sm:block"
                />
            )}
            <button type="button" onClick={handleLogOut} disabled={isBusy} title={`Logged in as ${session.user.email}`} className={buttonClass}>
                Log out
            </button>
        </div>
    );
}
