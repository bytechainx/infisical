import { useNavigate } from "@tanstack/react-router";

import { setV4Preference } from "@app/helpers/v4AppFlag";
import type { V4SwitchSource } from "@app/lib/analytics";

import { toast } from "../access/toast";
import { useV4Session } from "../data/session/contract";

export const useSwitchToClassic = () => {
  const navigate = useNavigate();
  const { organization } = useV4Session();
  return (v3Href: string, source: V4SwitchSource) => {
    if (!setV4Preference(false, { source, orgId: organization.id })) {
      toast({
        tone: "bad",
        title: "无法切换到经典 UI",
        description: "此浏览器阻止了保存该设置。"
      });
      return;
    }
    navigate({ href: v3Href, replace: true });
  };
};
