import { Alert } from "@infisical/cipher/ui/alert";
import { Text } from "@infisical/cipher/ui/text";

import type { FolderGrantsUsage } from "../../../data/secret-policies/contract";

export const GrantRevocationImpact = ({
  usage,
  targetProjectName = "the other project",
  folderCount
}: {
  usage: FolderGrantsUsage;
  targetProjectName?: string;
  folderCount: number;
}) => {
  const folders = folderCount === 1 ? "this folder" : "these folders";
  if (usage.isChecking) {
    return <Text muted>正在检查使用的密钥导入和引用 {folders}...</Text>;
  }
  if (!usage.isError && usage.total === 0) {
    return (
      <Text muted>
        以下位置无密钥导入或引用： {targetProjectName} 使用 {folders}.
      </Text>
    );
  }
  const references =
    usage.total === 1 ? "secret import or reference" : "secret imports and references";
  return (
    <Alert tone="warn">
      {usage.isError
        ? `无法检查使用情况。${targetProjectName} 中使用 ${folders} 的密钥导入和引用将停止解析`
        : `${targetProjectName} 中的 ${usage.total} ${references} ${usage.total === 1 ? "uses" : "use"} ${folders}，并将停止解析`}
      ，这可能会破坏依赖它们的密钥同步和其他集成。
    </Alert>
  );
};
