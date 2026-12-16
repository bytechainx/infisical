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
  ProjectPermissionCertificatePolicyActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { useDeleteCertificatePolicy } from "@app/hooks/api/certificatePolicies";
import { type TCertificatePolicy } from "@app/hooks/api/certificatePolicies";

import { PkiDocsUrls } from "../../../pki-docs-urls";
import { CreatePolicyModal } from "./CreatePolicyModal";
import { PolicyList } from "./PolicyList";

export const CertificatePoliciesTab = () => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<TCertificatePolicy | null>(null);

  const deletePolicy = useDeleteCertificatePolicy();

  const handleEditPolicy = (policy: TCertificatePolicy) => {
    setSelectedPolicy(policy);
    setIsEditModalOpen(true);
  };

  const handleDeletePolicy = (policy: TCertificatePolicy) => {
    setSelectedPolicy(policy);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedPolicy) return;

    await deletePolicy.mutateAsync({
      policyId: selectedPolicy.id
    });
    setIsDeleteModalOpen(false);
    setSelectedPolicy(null);
    createNotification({
      text: `证书策略“${selectedPolicy.name}”已成功删除`,
      type: "success"
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          证书策略
          <DocumentationLinkBadge href={PkiDocsUrls.settings.policies} />
        </CardTitle>
        <CardDescription>
          定义证书格式、用途及有效期的规则。
        </CardDescription>
        <CardAction>
          <ProjectPermissionCan
            I={ProjectPermissionCertificatePolicyActions.Create}
            a={ProjectPermissionSub.CertificatePolicies}
          >
            {(isAllowed) => (
              <Button
                variant="project"
                isDisabled={!isAllowed}
                onClick={() => setIsCreateModalOpen(true)}
              >
                <PlusIcon />
                创建策略
              </Button>
            )}
          </ProjectPermissionCan>
        </CardAction>
      </CardHeader>
      <CardContent>
        <PolicyList onEditPolicy={handleEditPolicy} onDeletePolicy={handleDeletePolicy} />
      </CardContent>

      <CreatePolicyModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
        }}
      />

      {selectedPolicy && (
        <>
          <CreatePolicyModal
            isOpen={isEditModalOpen}
            onClose={() => {
              setIsEditModalOpen(false);
              setSelectedPolicy(null);
            }}
            policy={selectedPolicy}
            mode="edit"
          />

          <ConfirmationAlertDialog
            isOpen={isDeleteModalOpen}
            description="此操作不可逆。"
            title={`删除证书策略 ${selectedPolicy.name}？`}
            onOpenChange={(isOpen) => {
              setIsDeleteModalOpen(isOpen);
              if (!isOpen) setSelectedPolicy(null);
            }}
            confirmKey={selectedPolicy.name}
            onConfirm={handleDeleteConfirm}
          />
        </>
      )}
    </Card>
  );
};
