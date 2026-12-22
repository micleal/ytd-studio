import { ListMusic } from "lucide-react";
import { Button } from "../button";

export function PlaylistSidebarList() {
  return (
    <Button variant="ghost" className="ml-auto bg-white/10 relative right-3">
      <ListMusic className="size-3.5" />
    </Button>
  );
}
