import { MediaPlayerView } from "@ytd/ui";

export function PlayerWindow() {
  return (
    <MediaPlayerView
      api={window.api}
      appTitle="YTD Player"
      isDev={import.meta.env.DEV}
    />
  );
}
