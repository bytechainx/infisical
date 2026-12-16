import { DocumentationLinkBadge } from "@app/components/v3";
import { ProviderIcon } from "@app/components/v3/platform/ProviderIcon";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import { SecretSync } from "@app/hooks/api/secretSyncs";

type Props = {
  destination: SecretSync;
  isConfigured: boolean;
  showDocLink?: boolean;
};

export const SecretSyncModalHeader = ({ destination, isConfigured, showDocLink = true }: Props) => {
  const destinationDetails = SECRET_SYNC_MAP[destination];

  return (
    <div className="flex w-full items-start gap-2">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-container">
        <ProviderIcon
          alt={`${destinationDetails.name} 徽标`}
          icon={destinationDetails.image}
          className="h-7 w-7 object-contain"
        />
      </div>
      <div>
        <div className="flex items-center gap-x-2 font-semibold text-label">
          {destinationDetails.name} 同步
          {showDocLink && (
            <DocumentationLinkBadge
              href={`https://infisical.com/docs/integrations/secret-syncs/${destination}`}
            />
          )}
        </div>
        <p className="text-sm leading-4 text-muted">
          {isConfigured
            ? `编辑 ${destinationDetails.name} 同步`
            : `将密钥同步至 ${destinationDetails.name}`}
        </p>
      </div>
    </div>
  );
};
