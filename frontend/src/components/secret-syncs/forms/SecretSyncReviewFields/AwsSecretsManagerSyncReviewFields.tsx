import { useFormContext } from "react-hook-form";
import { EyeIcon } from "lucide-react";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import {
  Badge,
  Detail,
  DetailLabel,
  DetailValue,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { AWS_REGIONS } from "@app/helpers/appConnections";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { AwsSecretsManagerSyncMappingBehavior } from "@app/hooks/api/secretSyncs/types/aws-secrets-manager-sync";

export const AwsSecretsManagerSyncReviewFields = () => {
  const { watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AWSSecretsManager }
  >();

  const [region, mappingBehavior, secretName, includeAllSubFolders, preserveFolderStructure] =
    watch([
      "destinationConfig.region",
      "destinationConfig.mappingBehavior",
      "destinationConfig.secretName",
      "includeAllSubFolders",
      "syncOptions.preserveFolderStructure"
    ]);

  const awsRegion = AWS_REGIONS.find((r) => r.slug === region);

  return (
    <>
      <Detail>
        <DetailLabel>区域</DetailLabel>
        <DetailValue className="flex items-center gap-1">
          {awsRegion?.name}
          <Badge variant="success">{awsRegion?.slug}</Badge>
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>映射行为</DetailLabel>
        <DetailValue className="capitalize">{mappingBehavior}</DetailValue>
      </Detail>
      {mappingBehavior === AwsSecretsManagerSyncMappingBehavior.ManyToOne && (
        <Detail>
          <DetailLabel>密钥名称</DetailLabel>
          <DetailValue>{secretName}</DetailValue>
        </Detail>
      )}
      {includeAllSubFolders &&
        mappingBehavior === AwsSecretsManagerSyncMappingBehavior.OneToOne && (
          <Detail>
            <DetailLabel>保留文件夹结构</DetailLabel>
            <DetailValue>
              <Badge variant={preserveFolderStructure ? "success" : "neutral"}>
                {preserveFolderStructure ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
        )}
    </>
  );
};

export const AwsSecretsManagerSyncOptionsReviewFields = () => {
  const { watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AWSSecretsManager }
  >();

  const [{ keyId, tags, syncSecretMetadataAsTags }] = watch(["syncOptions"]);

  return (
    <>
      {keyId && (
        <Detail>
          <DetailLabel>KMS 密钥</DetailLabel>
          <DetailValue>{keyId}</DetailValue>
        </Detail>
      )}
      {tags && tags.length > 0 && (
        <Detail>
          <DetailLabel>标签</DetailLabel>
          <DetailValue>
            <HoverCard>
              <HoverCardTrigger asChild>
                <div className="w-min">
                  <Badge variant="neutral">
                    <EyeIcon />
                    {tags.length} 标签{tags.length > 1 ? "s" : ""}
                  </Badge>
                </div>
              </HoverCardTrigger>
              <HoverCardContent side="right" className="w-fit max-w-xl p-1">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="p-2 whitespace-nowrap">密钥</TableHead>
                      <TableHead className="p-2">值</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tags.map((tag) => (
                      <TableRow key={tag.key}>
                        <TableCell className="p-2">{tag.key}</TableCell>
                        <TableCell className="p-2">{tag.value}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </HoverCardContent>
            </HoverCard>
          </DetailValue>
        </Detail>
      )}
      {syncSecretMetadataAsTags && (
        <Detail>
          <DetailLabel>将密钥元数据同步为资源标签</DetailLabel>
          <DetailValue>
            <Badge variant="success">已启用</Badge>
          </DetailValue>
        </Detail>
      )}
    </>
  );
};
