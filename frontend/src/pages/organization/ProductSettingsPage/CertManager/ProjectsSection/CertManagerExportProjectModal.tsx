import { useEffect, useState } from "react";
import { CheckCircle2Icon, InfoIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";
import {
  TCertManagerLegacyInstance,
  TExportCertManagerProjectResult,
  useExportCertManagerProject
} from "@app/hooks/api/certManagerInstance";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  source: TCertManagerLegacyInstance | null;
  activeInstance: TCertManagerLegacyInstance | null;
};

const plural = (n: number, singular: string, pluralForm: string) =>
  `${n} ${n === 1 ? singular : pluralForm}`;

export const CertManagerExportProjectModal = ({
  isOpen,
  onOpenChange,
  source,
  activeInstance
}: Props) => {
  const [result, setResult] = useState<TExportCertManagerProjectResult | null>(null);
  const exportMutation = useExportCertManagerProject();
  const { reset: resetMutation } = exportMutation;

  useEffect(() => {
    if (isOpen) {
      setResult(null);
      resetMutation();
    }
  }, [isOpen, resetMutation]);

  const handleExport = async () => {
    if (!source) return;
    try {
      const res = await exportMutation.mutateAsync({ sourceProjectId: source.id });
      setResult(res);
      createNotification({
        type: "success",
        text: `已导出 ${res.exportedCertificateAuthorities} 个 CA、${res.exportedCertificatePolicies} 条策略和 ${res.exportedCertificateProfiles} 个配置文件。`
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Failed to export project.";
      createNotification({ type: "error", text: detail });
    }
  };

  const canExport = Boolean(source && activeInstance && source.id !== activeInstance.id);

  const hasRenames =
    result &&
    result.renamedCertificateAuthorities.length +
      result.renamedCertificatePolicies.length +
      result.renamedCertificateProfiles.length >
      0;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {result ? (
          <>
            <DialogHeader className="gap-4">
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2Icon className="h-5 w-5 text-success" />
                导出完成
              </DialogTitle>
              <DialogDescription>
                {plural(
                  result.exportedCertificateAuthorities,
                  "certificate authority",
                  "certificate authorities"
                )}
                , {plural(result.exportedCertificatePolicies, "policy", "policies")}，以及{" "}
                {plural(result.exportedCertificateProfiles, "profile", "profiles")} 来自{" "}
                {source?.name ?? ""} 已导出至 {activeInstance?.name ?? ""}.
                {hasRenames
                  ? "部分资源存在名称冲突，已自动重命名。"
                  : ""}
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                关闭
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader className="gap-4">
              <DialogTitle>导出证书管理项目</DialogTitle>
              <DialogDescription>
                {activeInstance
                  ? `来自 ${source?.name ?? ""} 的所有证书颁发机构、策略和配置文件都将被复制到 ${activeInstance.name}。`
                  : "此组织尚未配置当前使用的证书管理项目。在执行任何导出操作前，组织管理员必须指定一个当前项目。"}
              </DialogDescription>
            </DialogHeader>

            <Alert variant="info">
              <InfoIcon />
              <AlertDescription>
                外部证书颁发机构及相关配置文件不包含在此导出中，将被跳过。
              </AlertDescription>
            </Alert>

            <DialogFooter>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button
                variant="project"
                isPending={exportMutation.isPending}
                isDisabled={!canExport}
                onClick={handleExport}
              >
                导出到当前项目
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
