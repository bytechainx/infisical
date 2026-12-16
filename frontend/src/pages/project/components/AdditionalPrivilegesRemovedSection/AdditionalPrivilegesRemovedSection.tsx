import { InfoIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";

const FOLDER_ACCESS_DOCS_URL =
  "https://infisical.com/docs/documentation/platform/access-controls/folder-rbac";

export const AdditionalPrivilegesRemovedSection = () => {
  return (
    <Alert variant="info">
      <InfoIcon />
      <AlertTitle>附加特权已被文件夹级访问权限替代</AlertTitle>
      <AlertDescription>
        文件夹级访问权限会覆盖角色权限，且在重命名或移动文件夹后依然有效。{" "}
        <a
          href={FOLDER_ACCESS_DOCS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline underline hover:opacity-80"
        >
          了解更多
        </a>
      </AlertDescription>
    </Alert>
  );
};
