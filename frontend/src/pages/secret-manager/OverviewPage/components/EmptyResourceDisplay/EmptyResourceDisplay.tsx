import { FolderPlusIcon, GlobeIcon, LayersIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";

import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub } from "@app/context";

type Props = {
  isFiltered?: boolean;
  variant?: "secrets" | "no-environments";
  onAddEnvironment?: () => void;
  hasSearch?: boolean;
  onSearchAllFolders?: () => void;
  onClearSearch?: () => void;
  isTableRow?: boolean;
};

export function EmptyResourceDisplay({
  isFiltered,
  variant = "secrets",
  onAddEnvironment,
  hasSearch,
  onSearchAllFolders,
  onClearSearch,
  isTableRow
}: Props) {
  if (variant === "no-environments") {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LayersIcon />
          </EmptyMedia>
          <EmptyTitle>暂无环境</EmptyTitle>
          <EmptyDescription>
            环境按阶段隔离密钥。添加一个环境以开始管理此项目的密钥。
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <ProjectPermissionCan
            I={ProjectPermissionActions.Create}
            a={ProjectPermissionSub.Environments}
          >
            {(isAllowed) => (
              <Button size="xs" isDisabled={!isAllowed} onClick={onAddEnvironment}>
                <PlusIcon />
                添加环境
              </Button>
            )}
          </ProjectPermissionCan>
        </EmptyContent>
      </Empty>
    );
  }

  let title = "This project doesn't have any secrets";
  let description = "Add some secrets to get started";

  if (isFiltered && hasSearch) {
    title = "No matches in this folder";
    description = "Try another search, or look across every folder in this project.";
  } else if (isFiltered) {
    title = "No resources match these filters";
    description = "Adjust or clear your filters and try again.";
  }

  return (
    <Empty
      variant={isTableRow ? "unstyled" : "default"}
      className={isTableRow ? "h-full" : "border"}
    >
      <EmptyHeader>
        <EmptyMedia variant="icon">{isFiltered ? <SearchIcon /> : <FolderPlusIcon />}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {hasSearch && (onSearchAllFolders || onClearSearch) && (
        <EmptyContent>
          <div className="flex gap-2">
            {onClearSearch && (
              <Button variant="outline" size="xs" onClick={onClearSearch}>
                <XIcon />
                清除搜索
              </Button>
            )}
            {onSearchAllFolders && (
              <Button variant="outline" size="xs" onClick={onSearchAllFolders}>
                <GlobeIcon />
                搜索所有文件夹
              </Button>
            )}
          </div>
        </EmptyContent>
      )}
    </Empty>
  );
}
