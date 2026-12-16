import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Skeleton,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useProject } from "@app/context";
import {
  TCertificateProfileWithDetails,
  useListCertificateProfiles
} from "@app/hooks/api/certificateProfiles";

import { ProfileRow } from "./ProfileRow";

interface Props {
  onEditProfile: (profile: TCertificateProfileWithDetails) => void;
  onCloneProfile: (profile: TCertificateProfileWithDetails) => void;
  onDeleteProfile: (profile: TCertificateProfileWithDetails) => void;
}

export const ProfileList = ({ onEditProfile, onCloneProfile, onDeleteProfile }: Props) => {
  const { currentProject } = useProject();

  const { data, isLoading } = useListCertificateProfiles({
    limit: 100,
    offset: 0,
    includeConfigs: true
  });

  const profiles = data?.certificateProfiles || [];

  if (!currentProject?.id) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>证书管理尚未设置</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (!profiles || profiles.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>暂无现有证书配置文件</EmptyTitle>
          <EmptyDescription>
            创建您的首个配置文件，开始在应用上签发证书。
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>名称</TableHead>
          <TableHead>签发 CA</TableHead>
          <TableHead>证书策略</TableHead>
          <TableHead className="w-5" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {profiles.map((profile) => (
          <ProfileRow
            key={profile.id}
            profile={profile}
            onEditProfile={onEditProfile}
            onCloneProfile={onCloneProfile}
            onDeleteProfile={onDeleteProfile}
          />
        ))}
      </TableBody>
    </Table>
  );
};
