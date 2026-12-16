import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Separator
} from "@app/components/v3";
import {
  BOOLEAN_SYNC_OPTION_FIELDS,
  getSyncOptionDisplayValue,
  getUnusedExportOptionKeys,
  VALUE_SYNC_OPTION_FIELDS
} from "@app/helpers/pkiSyncs";
import { PkiSyncExportFormat, TPkiSync } from "@app/hooks/api/pkiSyncs";

type Props = {
  pkiSync: TPkiSync;
};

const DESTINATION_OWNED_OPTIONS = new Set<string>(["exportFormat"]);

export const PkiSyncOptionsSection = ({ pkiSync }: Props) => {
  const syncOptions = pkiSync.syncOptions as Record<string, unknown> | undefined;
  const unusedOptionKeys = getUnusedExportOptionKeys(
    syncOptions?.exportFormat as PkiSyncExportFormat | undefined
  );

  return (
    <>
      <Separator />
      <Accordion type="multiple" variant="ghost">
        <AccordionItem value="sync-options">
          <AccordionTrigger className="py-4">同步选项</AccordionTrigger>
          <AccordionContent>
            <DetailGroup>
              {BOOLEAN_SYNC_OPTION_FIELDS.map(({ key, label }) => {
                const value = syncOptions?.[key];
                if (typeof value !== "boolean" || unusedOptionKeys.has(key)) return null;

                return (
                  <Detail key={key}>
                    <DetailLabel>{label}</DetailLabel>
                    <DetailValue>
                      <Badge variant={value ? "success" : "neutral"}>
                        {value ? "已启用" : "已禁用"}
                      </Badge>
                    </DetailValue>
                  </Detail>
                );
              })}
              {VALUE_SYNC_OPTION_FIELDS.map(({ key, label }) => {
                if (DESTINATION_OWNED_OPTIONS.has(key) || unusedOptionKeys.has(key)) return null;

                const displayValue = getSyncOptionDisplayValue(
                  pkiSync.destination,
                  key,
                  syncOptions?.[key]
                );
                if (displayValue === null) return null;

                return (
                  <Detail key={key}>
                    <DetailLabel>{label}</DetailLabel>
                    <DetailValue>
                      <Badge variant="neutral" className="max-w-full truncate">
                        {displayValue}
                      </Badge>
                    </DetailValue>
                  </Detail>
                );
              })}
            </DetailGroup>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </>
  );
};
