import { useSyncExternalStore } from "react";
import { getDraft, subscribeToDraft } from "../lib/draft";

export const useDraft = () => useSyncExternalStore(subscribeToDraft, getDraft);
