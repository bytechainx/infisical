import { useEffect, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldLabel,
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@app/components/v3";
import { useAssignCertificateToApplication } from "@app/hooks/api/certificates";
import { useListPkiApplications } from "@app/hooks/api/pkiApplications";
import { useDebounce } from "@app/hooks/useDebounce";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  certificateId: string;
};

export const AssignCertificateToApplicationModal = ({ isOpen, onClose, certificateId }: Props) => {
  const [selectedApplication, setSelectedApplication] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const { data, isPending } = useListPkiApplications(
    { search: debouncedSearch || undefined, limit: 20 },
    {
      enabled: isOpen
    }
  );
  const applications = data?.applications ?? [];
  const assign = useAssignCertificateToApplication();

  useEffect(() => {
    if (!isOpen) {
      setSelectedApplication(null);
      setSearch("");
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!selectedApplication) return;
    try {
      await assign.mutateAsync({ certificateId, applicationId: selectedApplication.id });
      createNotification({ type: "success", text: "证书已分配至应用" });
      onClose();
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Failed to assign certificate.";
      createNotification({ type: "error", text: detail });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>将证书分配给应用</DialogTitle>
          <DialogDescription>
            这是一个单向操作，一旦分配，证书便无法移动至其他应用。
          </DialogDescription>
        </DialogHeader>

        <Field>
          <FieldLabel>应用</FieldLabel>
          <FieldContent>
            <Popover open={popoverOpen} onOpenChange={setPopoverOpen} modal>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- PopoverTrigger sets aria-controls and aria-expanded
                  role="combobox"
                  className="w-full justify-between font-normal"
                >
                  <span className={selectedApplication ? "" : "text-muted"}>
                    {selectedApplication ? selectedApplication.name : "选择应用"}
                  </span>
                  <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
                <Command shouldFilter={false}>
                  <CommandInput
                    aria-label="搜索应用"
                    placeholder="搜索应用..."
                    value={search}
                    onValueChange={setSearch}
                  />
                  <CommandList>
                    <CommandEmpty>
                      {isPending ? "正在加载应用..." : "未找到应用。"}
                    </CommandEmpty>
                    <CommandGroup>
                      {applications.map((app) => (
                        <CommandItem
                          key={app.id}
                          value={app.id}
                          onSelect={() => {
                            setSelectedApplication({ id: app.id, name: app.name });
                            setPopoverOpen(false);
                          }}
                          className="gap-2"
                        >
                          <Check
                            className={
                              selectedApplication?.id === app.id ? "opacity-100" : "opacity-0"
                            }
                          />
                          <span className="truncate">{app.name}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </FieldContent>
        </Field>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            type="button"
            variant="project"
            isPending={assign.isPending}
            isDisabled={!selectedApplication || assign.isPending}
            onClick={handleSubmit}
          >
            分配
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
