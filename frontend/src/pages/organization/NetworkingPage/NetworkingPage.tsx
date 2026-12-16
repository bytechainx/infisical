import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";
import { useOrganization } from "@app/context";

import { NetworkingTabGroup } from "./components/NetworkingTabGroup/NetworkingTabGroup";

export const NetworkingPage = () => {
  const { isSubOrganization } = useOrganization();

  return (
    <>
      <PageTitle title="网络" />
      <meta property="og:image" content="/images/message.png" />
      <div className="flex w-full justify-center bg-page text-foreground-inverse">
        <div className="flex w-full max-w-8xl flex-col">
          <PageHeader
            scope={isSubOrganization ? "namespace" : "org"}
            title="网络"
            description="管理用于将 Infisical 安全连接到您的基础设施的网关和中继"
          />
          <NetworkingTabGroup />
        </div>
      </div>
    </>
  );
};
