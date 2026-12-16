import { CSSProperties, useEffect, useRef, useState } from "react";
import { ClipboardPasteIcon, PlusIcon, UploadIcon } from "lucide-react";

import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  TableCell,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub } from "@app/context";

type Props = {
  colSpan: number;
  onAddSecret: () => void;
  onImportSecrets: (step: "upload" | "paste") => void;
};

export const TableEmptyRow = ({ colSpan, onAddSecret, onImportSecrets }: Props) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentStyle, setContentStyle] = useState<CSSProperties>();

  useEffect(() => {
    const content = contentRef.current;
    const tableContainer = content?.closest<HTMLElement>('[data-slot="table-container"]');
    if (!content || !tableContainer) return undefined;

    const updateContentWidth = () => {
      setContentStyle({ width: tableContainer.clientWidth });
    };

    updateContentWidth();

    const resizeObserver = new ResizeObserver(updateContentWidth);
    resizeObserver.observe(tableContainer);

    return () => resizeObserver.disconnect();
  }, []);

  return (
    <ProjectPermissionCan I={ProjectPermissionActions.Create} a={ProjectPermissionSub.Secrets}>
      {(isAllowed) => (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={colSpan} className="h-64 p-0 whitespace-normal">
            <div ref={contentRef} className="sticky left-0 h-full" style={contentStyle}>
              <Empty variant="unstyled" className="h-full">
                <EmptyHeader>
                  <EmptyTitle>此表格为空。</EmptyTitle>
                  <EmptyDescription>将密钥文件拖放到此处</EmptyDescription>
                </EmptyHeader>
                <EmptyContent className="max-w-none flex-row flex-wrap justify-center gap-2">
                  <Tooltip open={!isAllowed ? undefined : false}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        isDisabled={!isAllowed}
                        onClick={() => onImportSecrets("upload")}
                      >
                        <UploadIcon />
                        上传密钥
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>访问被拒绝</TooltipContent>
                  </Tooltip>
                  <Tooltip open={!isAllowed ? undefined : false}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        isDisabled={!isAllowed}
                        onClick={() => onImportSecrets("paste")}
                      >
                        <ClipboardPasteIcon />
                        粘贴密钥
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>访问被拒绝</TooltipContent>
                  </Tooltip>
                  <Tooltip open={!isAllowed ? undefined : false}>
                    <TooltipTrigger asChild>
                      <Button variant="project" isDisabled={!isAllowed} onClick={onAddSecret}>
                        <PlusIcon />
                        添加新密钥
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>访问被拒绝</TooltipContent>
                  </Tooltip>
                </EmptyContent>
              </Empty>
            </div>
          </TableCell>
        </TableRow>
      )}
    </ProjectPermissionCan>
  );
};
