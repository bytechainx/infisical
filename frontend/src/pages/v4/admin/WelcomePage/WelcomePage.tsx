import { Media, Tile } from "@infisical/cipher/ui/item";
import { Stack } from "@infisical/cipher/ui/layout";
import { useRouteContext } from "@tanstack/react-router";

import { AuthPage } from "../../auth/components/AuthPage";
import { orgHref, useGo, v4Path } from "../../links";

export const WelcomePage = () => {
  const { organizationId } = useRouteContext({ from: "/v4/admin" });
  const go = useGo();
  return (
    <AuthPage
      variant="focused"
      pageTitle="Instance Ready"
      title="您的实例已就绪"
      footer="You can open the Server console later from the app navigation header."
    >
      <Stack gap={8}>
        <Tile
          media={<Media icon="building" />}
          title="前往仪表板"
          description="创建项目、管理密钥并邀请您的团队。"
          onClick={() => go(orgHref(organizationId, "/projects"))}
        />
        <Tile
          media={<Media icon="settings" />}
          title="打开服务器控制台"
          description="对实例配置进行精细调整。"
          onClick={() => go(v4Path("/admin"))}
        />
      </Stack>
    </AuthPage>
  );
};
