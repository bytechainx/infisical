import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";
import { ProjectType } from "@app/hooks/api/projects/types";

const PREVIEW_PRODUCTS: Partial<Record<ProjectType, string>> = {
  [ProjectType.InfraManager]: "Infrastructure Management"
};

export const PreviewBadge = ({ type }: { type: ProjectType }) => {
  const product = PREVIEW_PRODUCTS[type];
  if (!product) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant="warning"
          tabIndex={0}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          预览
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        {product} 处于预览阶段，可能会发生变更。不建议用于生产环境。
      </TooltipContent>
    </Tooltip>
  );
};
