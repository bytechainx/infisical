import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, Combobox, TextArea } from "@app/components/v3";
import {
  TAutoApprovalAiContextConnection,
  TAutoApprovalCatalog
} from "@app/hooks/api/approvalPolicies";
import { useOrgConnectionCreation } from "@app/pages/organization/AppConnections/AppConnectionsPage/components";

import { AUTO_APPROVAL_LIMITS, TDraftCondition } from "./autoApprovalDraft";
import { ConnectionIcon } from "./AutoApprovalLabels";
import { getAutoApprovalCatalogQuery, TAutoApprovalSource } from "./autoApprovalSource";

type Props = {
  source: TAutoApprovalSource;
  condition: TDraftCondition;
  ai: TAutoApprovalCatalog["ai"];
  isError: boolean;
  onChange: (condition: TDraftCondition) => void;
};

export const AutoApprovalAiCondition = ({ source, condition, ai, isError, onChange }: Props) => {
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<TAutoApprovalAiContextConnection[]>([]);
  const contextIds = condition.contextConnectionIds ?? [];

  const options = [
    ...ai.contextConnections,
    ...created.filter(
      (connection) => !ai.contextConnections.some((option) => option.id === connection.id)
    )
  ];
  const selected = contextIds.map(
    (id) =>
      options.find((option) => option.id === id) ?? {
        id,
        name: "Unavailable connection",
        app: "",
        tools: []
      }
  );
  const hasUnavailable = selected.some((connection) => !connection.app);

  const creation = useOrgConnectionCreation<TAutoApprovalAiContextConnection>(
    ai.contextApps,
    (connection) => {
      setCreated((previous) => [
        ...previous,
        { id: connection.id, name: connection.name, app: connection.app, tools: [] }
      ]);
      onChange({ ...condition, contextConnectionIds: [...contextIds, connection.id] });
      queryClient.invalidateQueries({ queryKey: getAutoApprovalCatalogQuery(source).queryKey });
    }
  );

  return (
    <div className="flex flex-col gap-4 pt-1 pb-1">
      <div className="flex flex-col gap-1">
        <p className="px-1.5 text-xs font-medium text-foreground">说明</p>
        <TextArea
          aria-label="AI 指令"
          value={condition.prompt ?? ""}
          onChange={(e) => onChange({ ...condition, prompt: e.target.value })}
          placeholder="如果关联工单是分配给请求者的未关闭事件，则自动批准。"
          maxLength={AUTO_APPROVAL_LIMITS.aiPromptLength}
          isError={isError}
          rows={3}
        />
      </div>
      <div className="flex flex-col gap-1">
        <p className="px-1.5 text-xs font-medium text-foreground">附加上下文</p>
        <Combobox
          multiple
          isClearable={false}
          aria-label="附加上下文"
          size="sm"
          options={options}
          value={selected}
          onValueChange={(next) =>
            onChange({
              ...condition,
              contextConnectionIds: next
                .slice(0, AUTO_APPROVAL_LIMITS.aiContextConnections)
                .map((option) => option.id)
            })
          }
          getOptionValue={(option) => option.id}
          getOptionLabel={(option) => option.name}
          renderOption={(option) => (
            <span className="flex items-center gap-2">
              <ConnectionIcon app={option.app} />
              {option.name}
            </span>
          )}
          placeholder="AI 可读取的连接..."
          emptyMessage="没有 AI 可读取的连接。"
          creation={
            contextIds.length < AUTO_APPROVAL_LIMITS.aiContextConnections ? creation : undefined
          }
        />
        <p className="px-1.5 text-xs text-muted">
          AI 可以从这些连接以及您请求表单字段所使用的连接中读取数据，例如用于查询 Jira 工单。
        </p>
        {hasUnavailable && (
          <p className="px-1.5 text-xs text-muted">
            连接不可用。您可能没有访问权限。
          </p>
        )}
      </div>
      <Alert variant="warning" className="py-1.5">
        <TriangleAlert />
        <AlertDescription className="text-xs">
          <p>
            请求者会填写原因和请求表单字段，并可能尝试在其中向 AI 提供指令。请保持 <b>已分配给请求者</b> 和{" "}
            <b>此前尚未使用过</b> 项此规则中的检查。
          </p>
        </AlertDescription>
      </Alert>
    </div>
  );
};
