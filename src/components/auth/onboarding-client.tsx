"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  GraduationCap,
  KeyRound,
  Loader2,
  Presentation,
} from "lucide-react";
import { toast } from "sonner";
import { createWorkspaceAction } from "@/lib/actions/workspaces";
import { SubjectTypeSchema, type SubjectType } from "@/lib/schemas/contracts";
import { SUBJECT_OPTIONS, SUBJECT_PRESETS } from "@/lib/constants/subjects";
import { toWorkspaceSlug } from "@/lib/utils/slug";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const OnboardingWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên Workspace phải có ít nhất 2 ký tự.")
    .max(100, "Tên Workspace tối đa 100 ký tự."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug phải có ít nhất 2 ký tự.")
    .max(60, "Slug tối đa 60 ký tự.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Chỉ dùng chữ thường không dấu, số và dấu gạch ngang (-)."
    ),
  default_subject: SubjectTypeSchema,
});

type OnboardingWorkspaceValues = z.infer<typeof OnboardingWorkspaceSchema>;

interface OnboardingClientProps {
  userName: string;
  hasWorkspace: boolean;
}

export function OnboardingClient({
  userName,
  hasWorkspace,
}: OnboardingClientProps) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<"teacher" | "student">(
    "teacher"
  );
  const [inviteCode, setInviteCode] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingWorkspaceValues>({
    resolver: zodResolver(OnboardingWorkspaceSchema),
    defaultValues: {
      name: "",
      slug: "",
      default_subject: "japanese",
    },
  });

  const currentSubject = useWatch({ control, name: "default_subject" });
  const currentPreset = SUBJECT_PRESETS[currentSubject];

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setValue("name", val, { shouldValidate: true });
    if (!slugTouched) {
      setValue("slug", toWorkspaceSlug(val), { shouldValidate: true });
    }
  }

  async function onCreateWorkspace(values: OnboardingWorkspaceValues) {
    const res = await createWorkspaceAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success("Đã tạo Workspace Giáo viên thành công!");
    router.replace("/studio");
    router.refresh();
  }

  function handleJoinClassroom(e: React.FormEvent) {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (code.length < 4) {
      toast.error("Vui lòng nhập mã lớp hợp lệ (tối thiểu 4 ký tự).");
      return;
    }
    router.push(`/join/${encodeURIComponent(code)}`);
  }

  return (
    <div className="w-full max-w-3xl space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Chào {userName || "bạn"} 👋
        </h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          Chọn cách bạn muốn bắt đầu với ManabiLMS. Bạn luôn có thể dùng cả 2
          vai trò trên cùng một tài khoản.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setSelectedRole("teacher")}
          className={`text-left rounded-xl border-2 p-5 transition-all min-h-[120px] ${
            selectedRole === "teacher"
              ? "border-indigo-600 bg-indigo-500/10 shadow-sm"
              : "border-border bg-card hover:border-slate-300"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                selectedRole === "teacher"
                  ? "bg-indigo-600 text-white"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <Presentation className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Tôi là Giáo viên / Gia sư
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Tạo không gian riêng để soạn giáo trình, quản lý lớp và chấm bài
                4 kỹ năng.
              </p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedRole("student")}
          className={`text-left rounded-xl border-2 p-5 transition-all min-h-[120px] ${
            selectedRole === "student"
              ? "border-emerald-600 bg-emerald-500/10 shadow-sm"
              : "border-border bg-card hover:border-slate-300"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                selectedRole === "student"
                  ? "bg-emerald-600 text-white"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <GraduationCap className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <p className="font-semibold text-foreground">Tôi là Học sinh</p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Nhập mã lớp do giáo viên gửi để xem lộ trình, làm bài và ôn lỗi
                sai.
              </p>
            </div>
          </div>
        </button>
      </div>

      {selectedRole === "teacher" ? (
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg text-foreground">
              Thiết lập Workspace Giáo viên
            </CardTitle>
            <CardDescription>
              Bạn có thể thay đổi tên, mô tả và nhãn kỹ năng bất kỳ lúc nào
              trong mục Cài đặt.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onCreateWorkspace)}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ws-name">Tên Workspace</Label>
                  <Input
                    id="ws-name"
                    placeholder="VD: Tiếng Nhật Cô Lan"
                    className="min-h-11"
                    {...register("name")}
                    onChange={handleNameChange}
                  />
                  {errors.name && (
                    <p className="text-xs text-rose-600">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ws-slug">Đường dẫn (slug)</Label>
                  <Input
                    id="ws-slug"
                    placeholder="tieng-nhat-co-lan"
                    className="min-h-11 font-mono text-sm"
                    {...register("slug")}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setValue("slug", e.target.value.toLowerCase(), {
                        shouldValidate: true,
                      });
                    }}
                  />
                  {errors.slug && (
                    <p className="text-xs text-rose-600">
                      {errors.slug.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Môn giảng dạy chính</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {SUBJECT_OPTIONS.map((option) => {
                    const active = currentSubject === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() =>
                          setValue(
                            "default_subject",
                            option.value as SubjectType,
                            { shouldValidate: true }
                          )
                        }
                        className={`rounded-lg border p-3 text-left transition-colors min-h-11 ${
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

              <div className="rounded-lg border border-border bg-muted/50 p-3.5 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Nhãn kỹ năng gợi ý tự động tạo cho Workspace:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {currentPreset.skillTags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="bg-card border border-border text-foreground/90"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
                {hasWorkspace && (
                  <Link
                    href="/studio"
                    className={buttonVariants({
                      variant: "outline",
                      className: "min-h-11",
                    })}
                  >
                    Về Teacher Studio
                  </Link>
                )}
                <Button
                  type="submit"
                  className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Đang tạo Workspace...
                    </>
                  ) : (
                    <>
                      Tạo Workspace & Bắt đầu
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg text-foreground">
              Tham gia lớp học bằng Mã mời
            </CardTitle>
            <CardDescription>
              Nhập mã lớp do giáo viên cung cấp (ví dụ: LAN-N4K05) hoặc vào
              thẳng Cổng Học sinh nếu chưa có mã.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleJoinClassroom}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/80" />
                <Input
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Nhập mã lớp (VD: LAN-N4K05)"
                  className="min-h-11 pl-9 font-mono uppercase tracking-wider"
                  maxLength={24}
                />
              </div>
              <Button
                type="submit"
                className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Tìm lớp học
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>

            <div className="flex items-center justify-between pt-2 border-t border-border/70">
              <span className="text-sm text-muted-foreground">Chưa có mã lớp?</span>
              <Link
                href="/learn"
                className={buttonVariants({
                  variant: "ghost",
                  className:
                    "min-h-11 text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 hover:bg-emerald-500/15",
                })}
              >
                Vào Cổng Học sinh →
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
