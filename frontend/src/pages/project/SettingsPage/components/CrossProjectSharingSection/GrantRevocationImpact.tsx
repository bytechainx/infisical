import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertDescription } from "@app/components/v3";

type Props = {
  usage: { isChecking: boolean; isError: boolean; total: number };
  targetProjectName?: string;
  folderCount: number;
};

export const GrantRevocationImpact = ({ usage, targetProjectName, folderCount }: Props) => {
  const folders = folderCount === 1 ? "this folder" : "these folders";
  const projectName = targetProjectName ?? "the other project";

  if (usage.isChecking) {
    return (
      <p className="text-sm text-label">
        正在检查使用的密钥导入和引用 {folders}...
      </p>
    );
  }

  if (!usage.isError && usage.total === 0) {
    return (
      <p className="text-sm text-label">
        以下位置无密钥导入或引用： {projectName} 使用 {folders}.
      </p>
    );
  }

  return (
    <Alert variant="warning">
      <TriangleAlertIcon />
      <AlertDescription>
        {usage.isError ? (
          <>
            无法检查用量。密钥导入和引用位于 {projectName} 使用{" "}
            {folders} 将停止解析
          </>
        ) : (
          <>
            {usage.total}{" "}
            {usage.total === 1 ? "密钥导入或引用" : "密钥导入和引用"} 在{" "}
            {projectName} {usage.total === 1 ? "使用" : "使用"} {folders} 并将停止解析
          </>
        )}
        ，这可能会破坏依赖它们的密钥同步和其他集成。
      </AlertDescription>
    </Alert>
  );
};
