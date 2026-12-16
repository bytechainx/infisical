import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";

import type { TCertificatePolicy } from "@app/hooks/api/certificatePolicies/types";
import type { TCertificateProfile } from "@app/hooks/api/certificateProfiles/types";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

export const DeletePolicyDialog = ({
  policy,
  onClose,
  onDeleted
}: {
  policy?: TCertificatePolicy;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("pkiPolicies").useDeletePolicy();
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={Boolean(policy)} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${policy?.name ?? "certificate policy"}？`}</AlertDialogTitle>
          <AlertDialogDescription>此操作无法撤销。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async (event) => {
              event.preventDefault();
              if (!policy) return;
              setPending(true);
              try {
                await remove.mutateAsync({ policyId: policy.id });
              } catch (error) {
                failed(`Couldn't delete ${policy.name}`, error);
                return;
              } finally {
                setPending(false);
              }
              saved(`Certificate policy ${policy.name} deleted`);
              onClose();
              onDeleted?.();
            }}
          >
            删除策略
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const DeleteProfileDialog = ({
  profile,
  onClose,
  onDeleted
}: {
  profile?: TCertificateProfile;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("pkiPolicies").useDeleteProfile();
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={Boolean(profile)} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${profile?.slug ?? "certificate profile"}？`}</AlertDialogTitle>
          <AlertDialogDescription>此操作无法撤销。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async (event) => {
              event.preventDefault();
              if (!profile) return;
              setPending(true);
              try {
                await remove.mutateAsync({ profileId: profile.id });
              } catch (error) {
                failed(`Couldn't delete ${profile.slug}`, error);
                return;
              } finally {
                setPending(false);
              }
              saved(`Certificate profile ${profile.slug} deleted`);
              onClose();
              onDeleted?.();
            }}
          >
            删除配置文件
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
