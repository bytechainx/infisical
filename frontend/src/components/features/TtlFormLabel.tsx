import { CircleHelpIcon, ExternalLinkIcon } from "lucide-react";

import { FieldLabel, Tooltip, TooltipContent, TooltipTrigger } from "../v3";

export const TtlFormLabel = ({ label }: { label: string }) => (
  <FieldLabel>
    {label}
    <Tooltip>
      <TooltipTrigger asChild>
        <CircleHelpIcon className="size-3.5 text-muted" />
      </TooltipTrigger>
      <TooltipContent className="max-w-lg">
        <span>
          示例：30m、1h、3d 等。{" "}
          <a
            href="https://github.com/vercel/ms?tab=readme-ov-file#examples"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium"
          >
            <span className="underline underline-offset-2">查看更多示例</span>{" "}
            <ExternalLinkIcon className="mb-0.5 inline size-3" />
          </a>
        </span>
      </TooltipContent>
    </Tooltip>
  </FieldLabel>
);
