import { useSettings } from "@getpaseo/plugin/client";
import { SettingsCard, SettingsRow, SettingsSection, SettingsSwitch } from "@getpaseo/plugin/client/ui";
import { connectPreferences } from "../shared/connect-preferences";

export function ConnectSettings() {
  const settings = useSettings(connectPreferences);

  return (
    <SettingsSection title="Tidewave Connect">
      <SettingsCard>
        {settings.status === "ready" ? (
          <SettingsSwitch
            label="Open Connect automatically"
            hint="Open and switch to one Connect tab per agent in the Paseo desktop app."
            value={settings.values.autoOpen}
            onValueChange={(autoOpen) => void settings.save({ ...settings.values, autoOpen }, settings.revision)}
            disabled={settings.saving}
          />
        ) : (
          <SettingsRow
            label="Open Connect automatically"
            hint={settings.status === "loading" ? "Loading preferences…" : undefined}
            error={settings.status === "loading" ? undefined : settings.error}
          />
        )}
        {settings.status === "ready" && (
          <SettingsSwitch
            label="Show Tidewave button"
            hint="Show a button above the message input when Connect is reachable and the agent has no open Connect tab."
            value={settings.values.showButton}
            onValueChange={(showButton) => void settings.save({ ...settings.values, showButton }, settings.revision)}
            disabled={settings.saving}
          />
        )}
        {settings.status === "ready" && settings.saveError && (
          <SettingsRow label="Could not save Connect settings" error={settings.saveError} />
        )}
      </SettingsCard>
    </SettingsSection>
  );
}
