import { useForm } from "react-hook-form";

import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Field,
  FieldLabel,
  TextArea
} from "@app/components/v3";
import { useRequestProjectAccess } from "@app/hooks/api";
import { Project, ProjectType } from "@app/hooks/api/projects/types";

type ContentProps = {
  projectId: string;
  isNoteRequired: boolean;
  onComplete: () => void;
};

const Content = ({ projectId, isNoteRequired, onComplete }: ContentProps) => {
  const form = useForm<{ note: string }>();
  const requestProjectAccess = useRequestProjectAccess();
  const noteValue = form.watch("note");

  const onFormSubmit = ({ note }: { note: string }) => {
    if (requestProjectAccess.isPending) return;
    requestProjectAccess.mutate(
      {
        comment: note.trim() || undefined,
        projectId
      },
      {
        onSuccess: () => {
          createNotification({
            type: "success",
            title: "访问请求已发送",
            text: "管理员将收到包含您请求的邮件"
          });
          onComplete();
        }
      }
    );
  };

  return (
    <form onSubmit={form.handleSubmit(onFormSubmit)} className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="note">理由</FieldLabel>
        <TextArea id="note" rows={3} {...form.register("note")} />
      </Field>
      <AlertDialogFooter>
        <AlertDialogCancel>取消</AlertDialogCancel>
        <Button
          type="submit"
          size="sm"
          variant="project"
          isPending={form.formState.isSubmitting}
          isDisabled={isNoteRequired && !noteValue?.trim()}
        >
          提交请求
        </Button>
      </AlertDialogFooter>
    </form>
  );
};

type RequestProjectAccessModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  project?: Project;
  onComplete?: () => void;
  title?: string;
  subTitle?: string;
};

export const RequestProjectAccessModal = ({
  isOpen,
  onOpenChange,
  project,
  onComplete,
  title = "Confirm Access Request",
  subTitle
}: RequestProjectAccessModalProps) => {
  if (!project) return null;

  const isNoteRequired = project.type === ProjectType.SecretManager;

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-xl!">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {subTitle ??
              (isNoteRequired
                ? `正在请求访问项目 ${project.name}。请填写申请理由，以便项目管理员审批您的请求。`
                : `正在请求访问项目 ${project.name}。您可以选择填写申请理由，以便项目管理员审批您的请求。`)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Content
          projectId={project.id}
          isNoteRequired={isNoteRequired}
          onComplete={() => {
            onOpenChange(false);
            if (onComplete) onComplete();
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
};
