import { TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";
import { TSecretSyncRecursiveConflict } from "@app/hooks/api/secretSyncs";

const MAX_DISPLAYED_CONFLICTS = 5;

type Props = {
  conflicts: TSecretSyncRecursiveConflict[];
  description: string;
};

export const SecretSyncRecursiveConflictsAlert = ({ conflicts, description }: Props) => (
  <Alert variant="danger">
    <TriangleAlert />
    <AlertTitle>
      {conflicts.length === 1
        ? "有 1 个密钥名称跨文件夹冲突"
        : `跨文件夹存在 ${conflicts.length} 个密钥名称冲突`}
    </AlertTitle>
    <AlertDescription>
      <p>{description}</p>
      <ul className="mt-1 space-y-2">
        {conflicts.slice(0, MAX_DISPLAYED_CONFLICTS).map((conflict) => (
          <li key={conflict.key}>
            <span className="font-mono font-semibold">&quot;{conflict.key}&quot;</span> 用于{" "}
            {conflict.paths.length} 文件夹：
            <ul className="mt-0.5 list-inside list-disc">
              {conflict.paths.map((path) => (
                <li key={path} className="font-mono">
                  {path}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {conflicts.length > MAX_DISPLAYED_CONFLICTS && (
        <p>和 {conflicts.length - MAX_DISPLAYED_CONFLICTS} 更多</p>
      )}
    </AlertDescription>
  </Alert>
);
