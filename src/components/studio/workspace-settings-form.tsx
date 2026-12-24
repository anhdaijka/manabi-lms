"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, RotateCcw, Save, X } from "lucide-react";
import { toast } from "sonner";
import { updateWorkspaceSettingsAction } from "@/lib/actions/workspaces";
import { SubjectTypeSchema, type SubjectType } from "@/lib/schemas/contracts";
import { SUBJECT_OPTIONS, SUBJECT_PRESETS } from "@/lib/constants/subjects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const SettingsFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên Workspace phải có ít nhất 2 ký tự.")
    .max(100, "Tên Workspace tối đa 100 ký tự."),
  bio: z.string().trim().max(500, "Giới thiệu tối đa 500 ký tự."),
  default_subject: SubjectTypeSchema,
});

type SettingsFormValues = z.infer<typeof SettingsFormSchema>;

interface WorkspaceSettingsFormProps {
  workspace: {
    id: string;
    name: string;
    slug: string;
    bio: string;
    default_subject: SubjectType;
    skill_tags: string[];
  };
  canEdit: boolean;
}

export function WorkspaceSettingsForm({
  workspace,
  canEdit,
}: WorkspaceSettingsFormProps) {
  const [skillTags, setSkillTags] = useState<string[]>(workspace.skill_tags);
  const [newTag, setNewTag] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(SettingsFormSchema),
    defaultValues: {
      name: workspace.name,
      bio: workspace.bio,
      default_subject: workspace.default_subject,
    },
  });

  const currentSubject = useWatch({ control, name: "default_subject" });

  function handleAddTag() {
    const trimmed = newTag.trim();
    if (!trimmed) return;
    if (trimmed.length > 40) {
      toast.error("Nhãn kỹ năng tối đa 40 ký tự.");
      return;
    }
    if (skillTags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      toast.error("Nhãn kỹ năng này đã tồn tại.");
      return;
    }
    if (skillTags.length >= 20) {
      toast.error("Tối đa 20 nhãn kỹ năng.");
      return;
    }
    setSkillTags((prev) => [...prev, trimmed]);
    setNewTag("");
  }

  function handleRemoveTag(tagToRemove: string) {
    if (skillTags.length <= 1) {
      toast.error("Cần giữ lại ít nhất 1 nhãn kỹ năng.");
      return;
    }
    setSkillTags((prev) => prev.filter((t) => t !== tagToRemove));
  }

  function handleResetPreset() {
    const preset = SUBJECT_PRESETS[currentSubject];
    setSkillTags([...preset.skillTags]);
    toast.success(`Đã áp dụng bộ nhãn mẫu cho ${preset.label}.`);
  }

  async function onSubmit(values: SettingsFormValues) {
    const res = await updateWorkspaceSettingsAction({
      workspace_id: workspace.id,
      name: values.name,
      bio: values.bio,
      default_subject: values.default_subject,
      skill_tags: skillTags,
    });

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success("Đã lưu cài đặt Workspace!");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card className="border-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Thông tin chung</CardTitle>
          <CardDescription>
            Thông tin hiển thị với học sinh khi tham gia các lớp học của bạn.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="settings-name">Tên Workspace</Label>
              <Input
                id="settings-name"
                disabled={!canEdit}
                className="min-h-11"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-rose-600">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-slug">Đường dẫn (slug)</Label>
              <Input
                id="settings-slug"
                value={workspace.slug}
                disabled
                className="min-h-11 bg-muted/50 font-mono text-sm text-muted-foreground"
              />
              <p className="text-xs text-muted-foreground/80">
                Đường dẫn cố định dùng để định danh Workspace của bạn.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-bio">Giới thiệu ngắn</Label>
            <Textarea
              id="settings-bio"
              rows={3}
              disabled={!canEdit}
              placeholder="VD: Giáo viên tiếng Nhật chuyên luyện thi JLPT N5–N3 và Kaiwa giao tiếp..."
              {...register("bio")}
            />
            {errors.bio && (
              <p className="text-xs text-rose-600">{errors.bio.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Môn học mặc định</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SUBJECT_OPTIONS.map((option) => {
                const active = currentSubject === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={!canEdit}
                    onClick={() =>
                      setValue("default_subject", option.value, {
                        shouldValidate: true,
                      })
                    }
                    className={`rounded-lg border p-3 text-left transition-colors min-h-11 disabled:opacity-60 ${
                      active
                        ? "border-indigo-600 bg-indigo-500/10 text-indigo-900 dark:text-indigo-300"
                        : "border-border bg-card text-foreground/90 hover:bg-muted/70"
                    }`}
                  >
                    <p className="text-sm font-medium">{option.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-lg">Nhãn kỹ năng gợi ý</CardTitle>
            <CardDescription>
              Dùng để gắn nhãn nhanh cho bài học và bài tập trong khóa học.
            </CardDescription>
          </div>
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-10 self-start sm:self-auto"
              onClick={handleResetPreset}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Dùng mẫu {SUBJECT_PRESETS[currentSubject].label}
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {skillTags.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="gap-1.5 px-3 py-1.5 text-sm bg-indigo-500/10 text-indigo-800 dark:text-indigo-300 border border-indigo-500/30"
              >
                <span>{tag}</span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Xóa nhãn ${tag}`}
                    className="rounded-full p-0.5 hover:bg-indigo-200/70 transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>

          {canEdit && (
            <div className="flex flex-col sm:flex-row gap-2 max-w-md">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Thêm nhãn mới (VD: Chữ Hán, Giao tiếp)"
                className="min-h-11"
                maxLength={40}
              />
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0"
                onClick={handleAddTag}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Thêm nhãn
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {canEdit && (
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 min-w-[160px] bg-indigo-600 text-white hover:bg-indigo-700"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Lưu thay đổi
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
