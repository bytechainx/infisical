import { useState } from "react";
import { PlusIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DocumentationLinkBadge
} from "@app/components/v3";
import {
  ProjectPermissionCertificateProfileActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  TCertificateProfileWithDetails,
  useDeleteCertificateProfile
} from "@app/hooks/api/certificateProfiles";

import { PkiDocsUrls } from "../../../pki-docs-urls";
import { CreateProfileModal } from "./CreateProfileModal";
import { ProfileList } from "./ProfileList";

export const CertificateProfilesTab = () => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCloneModalOpen, setIsCloneModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<TCertificateProfileWithDetails | null>(
    null
  );
  const deleteProfile = useDeleteCertificateProfile();

  const handleEditProfile = (profile: TCertificateProfileWithDetails) => {
    setSelectedProfile(profile);
    setIsEditModalOpen(true);
  };

  const handleCloneProfile = (profile: TCertificateProfileWithDetails) => {
    setSelectedProfile(profile);
    setIsCloneModalOpen(true);
  };

  const handleDeleteProfile = (profile: TCertificateProfileWithDetails) => {
    setSelectedProfile(profile);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedProfile) return;

    await deleteProfile.mutateAsync({
      profileId: selectedProfile.id
    });
    setIsDeleteModalOpen(false);
    setSelectedProfile(null);
    createNotification({
      text: `证书配置文件“${selectedProfile.slug}”已成功删除`,
      type: "success"
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          证书配置文件
          <DocumentationLinkBadge href={PkiDocsUrls.settings.profiles} />
        </CardTitle>
        <CardDescription>
          用于签发证书的可复用预设。每个证书配置文件均将证书颁发机构（证书签发方）与策略（应用的规则与设置）结合在一起。
        </CardDescription>
        <CardAction>
          <ProjectPermissionCan
            I={ProjectPermissionCertificateProfileActions.Create}
            a={ProjectPermissionSub.CertificateProfiles}
          >
            {(isAllowed) => (
              <Button
                variant="project"
                isDisabled={!isAllowed}
                onClick={() => setIsCreateModalOpen(true)}
              >
                <PlusIcon />
                创建配置文件
              </Button>
            )}
          </ProjectPermissionCan>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ProfileList
          onEditProfile={handleEditProfile}
          onCloneProfile={handleCloneProfile}
          onDeleteProfile={handleDeleteProfile}
        />
      </CardContent>

      <CreateProfileModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} />

      {selectedProfile && (
        <>
          <CreateProfileModal
            isOpen={isEditModalOpen}
            onClose={() => {
              setIsEditModalOpen(false);
              setSelectedProfile(null);
            }}
            profile={selectedProfile}
            mode="edit"
          />

          <CreateProfileModal
            isOpen={isCloneModalOpen}
            onClose={() => {
              setIsCloneModalOpen(false);
              setSelectedProfile(null);
            }}
            profile={selectedProfile}
            mode="clone"
          />

          <ConfirmationAlertDialog
            isOpen={isDeleteModalOpen}
            onOpenChange={(isOpen) => {
              setIsDeleteModalOpen(isOpen);
              if (!isOpen) {
                setSelectedProfile(null);
              }
            }}
            title={`删除证书配置文件 ${selectedProfile.slug}？`}
            description="此操作将永久移除该配置文件。已通过其签发的证书不受影响。"
            confirmKey={selectedProfile.slug}
            confirmLabel="Delete Profile"
            onConfirm={handleDeleteConfirm}
          />
        </>
      )}
    </Card>
  );
};
