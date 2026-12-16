import {
  ChevronsLeftRightEllipsisIcon,
  FilterIcon,
  FingerprintIcon,
  FolderIcon,
  HexagonIcon,
  ImportIcon,
  KeyIcon,
  RefreshCwIcon
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { WsTag } from "@app/hooks/api/tags/types";
import { RowType } from "@app/pages/secret-manager/OverviewPage/OverviewPage";

import { ResourceFilterMenuContent, type ResourceTypeOption } from "./ResourceFilterMenuContent";

// Use string literals to avoid circular dependency with OverviewPage at module init time
const OVERVIEW_RESOURCE_TYPES: ResourceTypeOption[] = [
  { type: "secret", label: "密钥", icon: <KeyIcon className="text-accent" /> },
  { type: "folder", label: "文件夹", icon: <FolderIcon className="text-folder" /> },
  {
    type: "dynamic",
    label: "动态密钥",
    icon: <FingerprintIcon className="text-dynamic-secret" />
  },
  {
    type: "rotation",
    label: "密钥轮换",
    icon: <RefreshCwIcon className="text-secret-rotation" />
  },
  {
    type: "import",
    label: "密钥导入",
    icon: <ImportIcon className="text-import" />
  },
  {
    type: "honeyToken",
    label: "蜜罐令牌",
    icon: <HexagonIcon className="text-warning" />
  },
  {
    type: "proxiedService",
    label: "代理服务",
    icon: <ChevronsLeftRightEllipsisIcon className="text-proxied-service" />
  }
];

type Props = {
  onToggleRowType: (resource: RowType) => void;
  rowTypeFilter: Record<RowType, boolean>;
  tags?: WsTag[];
  selectedTagSlugs: Record<string, boolean>;
  onToggleTag: (tagSlug: string) => void;
  onClearTags: () => void;
};

export function ResourceFilter({
  onToggleRowType,
  rowTypeFilter,
  tags,
  selectedTagSlugs,
  onToggleTag,
  onClearTags
}: Props) {
  const filterCount = Object.values(rowTypeFilter).filter(Boolean).length;
  const tagCount = Object.values(selectedTagSlugs).filter(Boolean).length;
  const isActive = filterCount > 0 || tagCount > 0;

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <IconButton
              aria-label="筛选资源"
              className="relative"
              size="md"
              variant={isActive ? "project" : "outline"}
            >
              <FilterIcon />
            </IconButton>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>筛选资源</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <ResourceFilterMenuContent
          resourceTypes={OVERVIEW_RESOURCE_TYPES}
          resourceTypeFilter={rowTypeFilter}
          onToggleResourceType={onToggleRowType as (type: string) => void}
          tags={tags}
          selectedTagSlugs={selectedTagSlugs}
          onToggleTag={onToggleTag}
          onClearTags={onClearTags}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
