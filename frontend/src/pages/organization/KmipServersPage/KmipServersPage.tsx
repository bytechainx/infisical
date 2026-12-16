import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";
import { ProjectType } from "@app/hooks/api/projects/types";

import { KmipServerTab } from "./components";

export const KmipServersPage = () => {
  return (
    <>
      <PageTitle title="KMIP 服务器" />
      <meta property="og:image" content="/images/message.png" />
      <div className="flex w-full justify-center bg-page text-foreground-inverse">
        <div className="w-full max-w-8xl">
          <PageHeader
            scope={ProjectType.KMS}
            title="KMIP 服务器"
            description="您在网络上运行的 KMIP 服务器，可让 KMIP 客户端在 Infisical KMS 中管理其密钥。"
          />
          <KmipServerTab />
        </div>
      </div>
    </>
  );
};
