import { TilePicker } from "@infisical/cipher/patterns/tile-picker";
import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { SmallText } from "@infisical/cipher/ui/text";

import { PKI_SYNC_MAP } from "@app/helpers/pkiSyncs";
import type { PkiSync } from "@app/hooks/api/pkiSyncs/enums";

import { ProviderIcon } from "../../../components/provider-icon";
import { useV4Adapter } from "../../../data/adapters";

export const PkiSyncDestinationPicker = ({
  onSelect
}: {
  onSelect: (destination: PkiSync) => void;
}) => {
  const { data: options, isPending } = useV4Adapter("pkiSyncs").useSyncOptions();

  if (isPending) return <Loader label="正在加载服务" />;

  return (
    <Stack gap={24}>
      <TilePicker
        mediaStyle="logo"
        items={(options ?? []).map(({ destination }) => {
          const { name, image, category } = PKI_SYNC_MAP[destination];
          return {
            value: destination,
            title: name,
            eyebrow: category,
            media: <ProviderIcon icon={image} alt="" size="fill" />,
            keywords: [destination]
          };
        })}
        onSelect={(destination) => onSelect(destination as PkiSync)}
        searchLabel="Search certificate sync services"
        searchPlaceholder="搜索服务..."
        noun="services"
      />
      <SmallText muted>
        找不到您要找的服务？{" "}
        <a href="https://community.infisical.com" target="_blank" rel="noopener noreferrer">
          在社区论坛告诉我们
        </a>{" "}
        或{" "}
        <a
          href="https://github.com/Infisical/infisical/discussions"
          target="_blank"
          rel="noopener noreferrer"
        >
          在 GitHub 上申请
        </a>
        .
      </SmallText>
    </Stack>
  );
};
