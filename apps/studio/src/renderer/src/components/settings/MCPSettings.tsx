import { Plus } from "lucide-react";

import { Badge, Button, McpIcon as Mcp } from "@ytd/ui";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableCell,
  TableFooter,
  TableRow,
} from "@ytd/ui/components/table";

export function MCPSettings() {
  return (
    <div className="flex flex-col space-y-4">
      <section
        className="bg-muted/20 space-y-3 rounded-lg border p-4"
        aria-labelledby="mcp-server-status-title"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mcp className="text-muted-foreground h-4 w-4" />
            <h3 className="text-sm font-medium">Server status</h3>
          </div>
          <Badge variant="success">● online</Badge>
        </div>
      </section>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="ml-4 text-lg font-semibold">MCP Servers</h2>
          <Button variant="outline" size="sm">
            <Plus />
            Add server
          </Button>
        </div>
        <section className="bg-muted/20 space-y-3 rounded-lg border">
          <Table>
            <TableHeader className="border-b">
              <TableRow>
                <TableHead>Head</TableHead>
                <TableHead>Head2</TableHead>
                <TableHead>Head3</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-muted-foreground">
              <TableRow>
                <TableCell>Cell</TableCell>
                <TableCell>Cell2</TableCell>
                <TableCell>Cell3</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </section>
      </div>
    </div>
  );
}
