import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { EllipsisVerticalIcon, GlobeIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Combobox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { getApiErrorMessage } from "@app/helpers/errors";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { useDebounce, usePagination, usePopUp, useResetPageHelper } from "@app/hooks";
import {
  useAdminCreateEmailDomain,
  useAdminDeleteEmailDomain,
  useAdminGetEmailDomains,
  useAdminGetOrganizations
} from "@app/hooks/api";
import { ConfirmActionDialog } from "@app/pages/admin/components/ConfirmActionDialog";
import { V3TableEmptyState, V3TableSkeleton } from "@app/pages/admin/components/V3TableHelpers";

const AddEmailDomainSchema = z.object({
  organization: z.object({ id: z.string(), name: z.string() }),
  domain: z.string().trim().toLowerCase().min(1, "域名为必填项")
});

type AddEmailDomainFormData = z.infer<typeof AddEmailDomainSchema>;
type OrganizationOption = AddEmailDomainFormData["organization"];

const AddEmailDomainContent = ({ onClose }: { onClose: () => void }) => {
  const createEmailDomain = useAdminCreateEmailDomain();
  const organizationSelectId = useId();

  const {
    handleSubmit,
    control,
    formState: { isSubmitting, errors }
  } = useForm<AddEmailDomainFormData>({
    resolver: zodResolver(AddEmailDomainSchema),
    defaultValues: {
      domain: ""
    }
  });

  const [searchOrgFilter, setSearchOrgFilter] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useDebounce(searchOrgFilter, 500);

  const { data, isPending } = useAdminGetOrganizations({
    limit: 20,
    searchTerm: debouncedSearchTerm
  });

  const { organizations = [] } = data ?? {};

  const onSubmit = async ({ organization, domain }: AddEmailDomainFormData) => {
    try {
      await createEmailDomain.mutateAsync({ orgId: organization.id, domain });
      createNotification({
        text: "邮箱域名添加成功",
        type: "success"
      });
      onClose();
    } catch (err) {
      createNotification({
        text: getApiErrorMessage(err) || "添加邮箱域名失败",
        type: "error"
      });
    }
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
      <Controller
        control={control}
        name="organization"
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel htmlFor={organizationSelectId}>组织</FieldLabel>
            <Combobox<OrganizationOption>
              id={organizationSelectId}
              isLoading={searchOrgFilter !== debouncedSearchTerm || isPending}
              isError={Boolean(error)}
              options={organizations.map(({ id, name }) => ({ id, name }))}
              getOptionLabel={(org) => org.name}
              getOptionValue={(org) => org.id}
              value={field.value ?? null}
              onValueChange={field.onChange}
              onClear={() => field.onChange(undefined)}
              placeholder="选择组织..."
              searchPlaceholder="搜索组织..."
              searchAriaLabel="Search organizations"
              shouldFilter={false}
              includeMissingSelectedOptions
              modal
              onInputValueChange={(value) => {
                setSearchOrgFilter(value);
                if (!value) setDebouncedSearchTerm("");
              }}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        control={control}
        name="domain"
        render={({ field }) => (
          <Field>
            <FieldLabel htmlFor="verified-email-domain">域名</FieldLabel>
            <Input
              id="verified-email-domain"
              placeholder="company.com"
              isError={Boolean(errors.domain)}
              {...field}
            />
            <FieldError>{errors.domain?.message}</FieldError>
          </Field>
        )}
      />
      <DialogFooter>
        <Button variant="ghost" type="button" onClick={onClose}>
          取消
        </Button>
        <Button variant="neutral" type="submit" isPending={isSubmitting}>
          添加域名
        </Button>
      </DialogFooter>
    </form>
  );
};

const AddEmailDomainModal = ({
  isOpen,
  onOpenChange
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle>添加已验证的邮箱域名</DialogTitle>
        </DialogHeader>
        <AddEmailDomainContent onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
};

export const EmailDomainsTable = () => {
  const [searchFilter, setSearchFilter] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchFilter, 500);

  const { handlePopUpToggle, popUp, handlePopUpOpen, handlePopUpClose } = usePopUp([
    "deleteEmailDomain",
    "addEmailDomain"
  ] as const);

  const { offset, limit, setPage, perPage, page, setPerPage } = usePagination("", {
    initPerPage: getUserTablePreference(
      "ResourceOverviewEmailDomainsTable",
      PreferenceKey.PerPage,
      10
    )
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("ResourceOverviewEmailDomainsTable", PreferenceKey.PerPage, newPerPage);
  };

  const { data, isPending } = useAdminGetEmailDomains({
    limit,
    offset,
    searchTerm: debouncedSearchTerm
  });

  const { emailDomains, totalCount = 0 } = data ?? {};
  const isEmpty = !isPending && !totalCount;

  useResetPageHelper({ totalCount, offset, setPage });

  const { mutateAsync: deleteEmailDomain } = useAdminDeleteEmailDomain();

  const handleDelete = async () => {
    const { emailDomainId } = popUp.deleteEmailDomain.data as {
      emailDomainId: string;
    };
    await deleteEmailDomain(emailDomainId);
    createNotification({ text: "邮箱域名已删除", type: "success" });
    handlePopUpClose("deleteEmailDomain");
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>邮箱域名</CardTitle>
        <CardDescription>管理整个实例中已验证的电子邮件域名。</CardDescription>
        <CardAction>
          <Button variant="neutral" onClick={() => handlePopUpOpen("addEmailDomain")}>
            <PlusIcon />
            添加域名
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="搜索邮箱域名"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="按域名或组织名称搜索..."
          />
        </InputGroup>
        <div className="mt-4">
          {!isEmpty && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/3">域名</TableHead>
                  <TableHead className="w-1/3">组织</TableHead>
                  <TableHead className="w-1/6">状态</TableHead>
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isPending && <V3TableSkeleton columns={4} name="email-domains" />}
                {!isPending &&
                  emailDomains?.map((ed) => (
                    <TableRow key={ed.id} className="w-full">
                      <TableCell className="max-w-0">
                        <p className="truncate">{ed.domain}</p>
                      </TableCell>
                      <TableCell className="max-w-0">
                        <p className="truncate">{ed.orgName ?? ed.orgId}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={ed.status === "verified" ? "success" : "warning"}>
                          {ed.status}
                        </Badge>
                      </TableCell>
                      <TableCell variant="action">
                        <div className="flex justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton aria-label="选项" size="xs" variant="ghost">
                                <EllipsisVerticalIcon />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent sideOffset={2} align="end">
                              <DropdownMenuItem
                                onClick={() =>
                                  handlePopUpOpen("deleteEmailDomain", {
                                    emailDomainId: ed.id,
                                    domain: ed.domain
                                  })
                                }
                              >
                                <Trash2Icon />
                                删除域名
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
          {!isPending && isEmpty && (
            <V3TableEmptyState title="未找到邮箱域名" icon={GlobeIcon} />
          )}
          {!isPending && totalCount > 0 && (
            <Pagination
              count={totalCount}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={handlePerPageChange}
            />
          )}
        </div>
      </CardContent>
      <ConfirmActionDialog
        isOpen={popUp.deleteEmailDomain.isOpen}
        confirmationKey="delete"
        title={`确定要删除域名 ${(popUp?.deleteEmailDomain?.data as { domain: string })?.domain || ""} 吗？`}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteEmailDomain", isOpen)}
        onConfirm={handleDelete}
      />
      <AddEmailDomainModal
        isOpen={popUp.addEmailDomain.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("addEmailDomain", isOpen)}
      />
    </Card>
  );
};
