import { useEffect, useState } from "react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";

type Instance = {
  id: string;
  name: string;
  slug: string;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  instances: Instance[];
  orgDefaultProjectId: string | null;
  onSelect: (projectId: string) => void;
};

export const CertManagerSelectInstanceModal = ({
  isOpen,
  onOpenChange,
  instances,
  orgDefaultProjectId,
  onSelect
}: Props) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) setSelectedId(orgDefaultProjectId);
  }, [isOpen, orgDefaultProjectId]);

  const handleOpenProject = () => {
    if (selectedId) onSelect(selectedId);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="gap-4">
          <DialogTitle>选择一个证书管理器项目</DialogTitle>
          <DialogDescription>
            您的组织拥有多个证书管理项目。请选择一个以继续。合并为单个项目后，此提示将不再出现。{" "}
            <a
              href="https://infisical.com/docs/documentation/platform/pki/migration"
              target="_blank"
              rel="noopener noreferrer"
              className="text-project hover:underline"
            >
              查看迁移指南。
            </a>
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">证书管理器项目</span>
          <Select value={selectedId ?? undefined} onValueChange={setSelectedId}>
            <SelectTrigger className="w-full min-w-0">
              <SelectValue placeholder="选择项目" />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72 w-(--radix-select-trigger-width)">
              {instances.map((instance) => (
                <SelectItem
                  key={instance.id}
                  value={instance.id}
                  description={
                    instance.id === orgDefaultProjectId ? "组织默认" : undefined
                  }
                >
                  <span className="truncate">{instance.slug}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="project" isDisabled={!selectedId} onClick={handleOpenProject}>
            开启
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
