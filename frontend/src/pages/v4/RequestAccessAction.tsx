import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Textarea } from "@infisical/cipher/ui/textarea";

import {
  OrgPermissionProjectActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { type Project, ProjectType } from "@app/hooks/api/projects/types";

import { useOrgPermission } from "./access/permissions";
import { failed, saved } from "./access/toast";
import { useV4Adapter } from "./data/adapters";

type RequestableProject = Pick<Project, "id" | "name"> & { type?: ProjectType };

export const RequestAccessDialog = ({
  project,
  onOpenChange,
  onRequested
}: {
  project?: RequestableProject;
  onOpenChange: (open: boolean) => void;
  onRequested?: () => void;
}) => {
  const requestAccess = useV4Adapter("projects").useRequestProjectAccess();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const isNoteRequired = !project?.type || project.type === ProjectType.SecretManager;
  const isNoteMissing = isNoteRequired && !note.trim();
  const close = () => {
    setNote("");
    onOpenChange(false);
  };
  const submit = async () => {
    if (!project || isNoteMissing) return;
    setPending(true);
    try {
      await requestAccess.mutateAsync({ projectId: project.id, comment: note.trim() || undefined });
      saved("Access request sent. Admins will receive an email of your request.");
      onRequested?.();
      close();
    } catch (error) {
      failed("Failed to request project access", error);
    } finally {
      setPending(false);
    }
  };
  return (
    <Dialog open={Boolean(project)} onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>确认访问请求</DialogTitle>
          <DialogDescription>
            {project?.name
              ? `${project.name} 的管理员将审核此请求。`
              : "项目管理员将审核此请求。"}
          </DialogDescription>
        </DialogHeader>
        <form
          id="request-project-access"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Field label="理由" optional={!isNoteRequired} wide>
            <Textarea
              rows={3}
              maxLength={2500}
              placeholder="为什么您需要访问此项目？"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            取消
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="request-project-access"
            loading={pending}
            disabledReason={
              isNoteMissing ? "Add a justification explaining why you need access" : undefined
            }
          >
            提交请求
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const RequestAccessAction = ({ projectId }: { projectId: string }) => {
  const { permission } = useOrgPermission();
  const { data } = useV4Adapter("projects").useSearchProjects({
    projectIds: [projectId],
    options: { enabled: Boolean(projectId) }
  });
  const [requesting, setRequesting] = useState<RequestableProject>();
  const [requested, setRequested] = useState(false);
  if (!permission.can(OrgPermissionProjectActions.RequestAccess, OrgPermissionSubjects.Project))
    return null;
  const project = data?.projects.find((entry) => entry.id === projectId);
  return (
    <>
      <Button
        variant="outline"
        disabledReason={requested ? "Access requested. An admin will review it." : undefined}
        onClick={() => setRequesting(project ?? { id: projectId, name: "" })}
      >
        {requested ? "已请求访问" : "请求访问权限"}
      </Button>
      <RequestAccessDialog
        project={requesting}
        onOpenChange={() => setRequesting(undefined)}
        onRequested={() => setRequested(true)}
      />
    </>
  );
};
