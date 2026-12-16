import { ClipboardCopyIcon, DownloadIcon } from "lucide-react";

import { Button } from "@app/components/v3/generic/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@app/components/v3/generic/Dropdown";

import type { ExportFormat } from "../data-export";

type Props = {
  onExport: (format: ExportFormat) => void;
  onCopy: (format: ExportFormat) => void;
  disabled?: boolean;
};

export function ExportDropdown({ onExport, onCopy, disabled }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="xs" disabled={disabled} title="导出">
          <DownloadIcon />
          导出
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => onExport("csv")}>
          <DownloadIcon className="size-3.5" />
          下载为 CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport("json")}>
          <DownloadIcon className="size-3.5" />
          下载为 JSON
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onCopy("csv")}>
          <ClipboardCopyIcon className="size-3.5" />
          复制为 CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onCopy("json")}>
          <ClipboardCopyIcon className="size-3.5" />
          复制为 JSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
