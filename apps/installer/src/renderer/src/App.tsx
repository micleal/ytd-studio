import { TitleBar } from "./components/TitleBar";

export default function App() {
  return (
    <div>
      <TitleBar
        onMinimize={() => void window.api.minimizeWindow()}
        onClose={() => void window.api.closeWindow()}
      />
    </div>
  );
}
