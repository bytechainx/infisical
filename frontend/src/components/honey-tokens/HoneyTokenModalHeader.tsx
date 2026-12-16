import { DocumentationLinkBadge, SheetDescription, SheetTitle } from "@app/components/v3";
import { ProviderIcon } from "@app/components/v3/platform/ProviderIcon";
import { HONEY_TOKEN_MAP } from "@app/helpers/honeyTokens";
import { HoneyTokenType } from "@app/hooks/api/honeyTokens/enums";

type Props = {
  type: HoneyTokenType;
  isEdit?: boolean;
};

export const HoneyTokenModalHeader = ({ type, isEdit }: Props) => {
  const details = HONEY_TOKEN_MAP[type];

  return (
    <div className="flex w-full items-center gap-3">
      <ProviderIcon alt={`${details.name} 徽标`} icon={details.image} className="h-10 w-10" />
      <div className="flex flex-col gap-1">
        <SheetTitle className="flex items-center gap-x-2">
          {isEdit ? "编辑" : ""} {details.name} 蜜罐令牌
          <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/honey-tokens/overview" />
        </SheetTitle>
        <SheetDescription className="leading-4 text-muted">
          放置一个在被访问时触发告警的诱饵凭据
        </SheetDescription>
      </div>
    </div>
  );
};
