import { MediaPlayerView } from "@ytd/ui";

export function PlayerWindow() {
  return (
    <MediaPlayerView
      api={window.api}
      appTitle="YTD Studio"
      isDev={import.meta.env.DEV}
    />
  );
}
