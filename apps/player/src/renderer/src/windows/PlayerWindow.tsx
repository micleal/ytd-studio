import { MediaPlayerView } from "@ytd/ui";

export function PlayerWindow() {
  return (
    <MediaPlayerView
      api={window.api}
      appTitle="YTD Player"
      defaultPlayerTitle={`YTD Player${import.meta.env.DEV ? " [DEV]" : ""}`}
      isDev={import.meta.env.DEV}
    />
  );
}
