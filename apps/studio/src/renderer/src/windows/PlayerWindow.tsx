import { MediaPlayerView } from "../components/player/MediaPlayerView";

export function PlayerWindow() {
  return (
    <MediaPlayerView
      api={window.api}
      appTitle="YTD Studio"
      isDev={import.meta.env.DEV}
    />
  );
}
