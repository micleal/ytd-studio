import { useCallback } from "react";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { DEFAULT_DEBUG_PREFERENCES } from "@ytd/shared";
import type { DebugPreferences } from "@ytd/shared";
import { settingsAtom, updateSettingsAtom } from "../lib/atoms";

export { DEFAULT_DEBUG_PREFERENCES };
export type { DebugPreferences };

export function useDebugSettings() {
  const settingsResult = useAtomValue(settingsAtom);
  const updateSettings = useAtomSet(updateSettingsAtom);

  const prefs: DebugPreferences = AsyncResult.match(settingsResult, {
    onInitial: () => DEFAULT_DEBUG_PREFERENCES,
    onFailure: () => DEFAULT_DEBUG_PREFERENCES,
    onSuccess: ({ value }) => ({
      ytDlpDebugMode: value.ytDlpDebugMode,
    }),
  });

  const isLoading = AsyncResult.isInitial(settingsResult);

  const update = useCallback(
    <K extends keyof DebugPreferences>(
      key: K,
      value: DebugPreferences[K],
    ) => {
      updateSettings({ [key]: value });
    },
    [updateSettings],
  );

  const resetAll = useCallback(() => {
    updateSettings(DEFAULT_DEBUG_PREFERENCES);
  }, [updateSettings]);

  return {
    prefs,
    isLoading,
    update,
    resetAll,
  };
}
