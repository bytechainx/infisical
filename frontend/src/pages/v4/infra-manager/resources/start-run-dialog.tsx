import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { RadioGroup, RadioGroupCard } from "@infisical/cipher/ui/radio-group";

import {
  INFRA_RUN_KIND_DESCRIPTIONS,
  INFRA_RUN_KIND_LABELS,
  InfraRunKind
} from "@app/hooks/api/infraManager";

import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { useGo } from "../../links";
import { attempt, infraHref } from "./shared";

export const StartRunDialog = ({
  orgId,
  projectId,
  onOpenChange
}: {
  orgId: string;
  projectId: string;
  onOpenChange: (open: boolean) => void;
}) => {
  const { actions } = useV4Adapter("infraManager");
  const { user } = useV4Session();
  const go = useGo();
  const [kind, setKind] = useState(InfraRunKind.PlanAndApply);
  const [message, setMessage] = useState("");
  const [starting, setStarting] = useState(false);

  return (
    <Dialog open onOpenChange={(open) => !starting && onOpenChange(open)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>开始运行</DialogTitle>
        </DialogHeader>
        <form
          id="infra-start-run"
          onSubmit={async (event) => {
            event.preventDefault();
            if (starting) return;
            setStarting(true);
            let runId = "";
            const isStarted = await attempt(
              actions
                .startRun({
                  projectId,
                  kind,
                  message: message.trim() || `${INFRA_RUN_KIND_LABELS[kind]} from the dashboard`,
                  createdBy: user.name || user.email
                })
                .then((run) => {
                  runId = run.id;
                }),
              "Run started",
              "Couldn't start the run"
            );
            setStarting(false);
            if (!isStarted) return;
            onOpenChange(false);
            go(infraHref(orgId, projectId, `/runs/${runId}`));
          }}
        >
          <Stack gap={16}>
            <Field label="运行类型">
              <RadioGroup value={kind} onValueChange={(value) => setKind(value as InfraRunKind)}>
                {Object.values(InfraRunKind).map((value) => (
                  <RadioGroupCard
                    key={value}
                    value={value}
                    title={INFRA_RUN_KIND_LABELS[value]}
                    description={INFRA_RUN_KIND_DESCRIPTIONS[value]}
                  />
                ))}
              </RadioGroup>
            </Field>
            <Field label="消息" optional description="显示在运行列表中。">
              <Input
                value={message}
                maxLength={255}
                placeholder="需要执行此运行的原因"
                onChange={(event) => setMessage(event.target.value)}
              />
            </Field>
          </Stack>
        </form>
        <DialogFooter>
          <Button
            variant="ghost"
            disabledReason={starting ? "The run is being started." : undefined}
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button variant="accent" type="submit" form="infra-start-run" loading={starting}>
            开始运行
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
