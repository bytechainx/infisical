import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";

import { ServerAdminsTable } from "./components";

export const AccessManagementPage = () => {
  return (
    <div className="h-full text-foreground">
      <PageTitle title="访问控制" />
      <div className="mx-auto flex flex-col justify-between">
        <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
          <PageHeader
            scope="instance"
            title="服务器管理员访问控制"
            description="管理您的 Infisical 实例中的服务器管理员。"
          />
          <ServerAdminsTable />
        </div>
      </div>
    </div>
  );
};
