"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Mail, Lock, User, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { getClientAppOrigin } from "@/lib/constants/site";
import { sanitizeRedirectPath } from "@/lib/utils/redirect";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const RegisterSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Họ và tên phải có ít nhất 2 ký tự.")
      .max(100, "Họ và tên tối đa 100 ký tự."),
    email: z.string().trim().email("Email không hợp lệ."),
    password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

type RegisterValues = z.infer<typeof RegisterSchema>;

interface RegisterFormProps {
  redirectTo?: string;
}

export function RegisterForm({ redirectTo }: RegisterFormProps) {
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const safeRedirect = redirectTo ? sanitizeRedirectPath(redirectTo) : undefined;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: RegisterValues) {
    const supabase = createClient();
    const callbackUrl = new URL("/auth/callback", getClientAppOrigin());
    if (safeRedirect) {
      callbackUrl.searchParams.set("redirect", safeRedirect);
    }

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: callbackUrl.toString(),
        data: {
          full_name: values.fullName,
        },
      },
    });

    if (error) {
      toast.error(
        error.message.includes("already registered")
          ? "Email này đã được đăng ký. Vui lòng đăng nhập."
          : error.message
      );
      return;
    }

    if (data.session) {
      toast.success("Tạo tài khoản thành công!");
      window.location.assign(safeRedirect ?? "/learn");
      return;
    }

    setSubmittedEmail(values.email);
    setNeedsEmailConfirm(true);
  }

  async function handleGoogleSignup() {
    setIsGoogleLoading(true);
    try {
      const supabase = createClient();
      const callbackUrl = new URL("/auth/callback", getClientAppOrigin());
      if (safeRedirect) {
        callbackUrl.searchParams.set("redirect", safeRedirect);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (error) {
        toast.error("Không thể kết nối Google OAuth. Vui lòng thử lại.");
        setIsGoogleLoading(false);
      }
    } catch {
      toast.error("Đã xảy ra lỗi khi đăng ký bằng Google.");
      setIsGoogleLoading(false);
    }
  }

  const loginHref = safeRedirect
    ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
    : "/login";

  if (needsEmailConfirm) {
    return (
      <Card className="w-full max-w-md border-slate-200 shadow-sm text-center">
        <CardHeader className="space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl font-bold text-slate-900">
            Kiểm tra hộp thư của bạn
          </CardTitle>
          <CardDescription className="text-slate-600">
            Chúng tôi đã gửi liên kết xác nhận tới{" "}
            <span className="font-medium text-slate-900">{submittedEmail}</span>.
            Vui lòng mở email để hoàn tất đăng ký.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center pt-2">
          <Link
            href={loginHref}
            className={buttonVariants({ variant: "outline", className: "min-h-11" })}
          >
            Quay lại đăng nhập
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md border-slate-200 shadow-sm">
      <CardHeader className="space-y-1.5 text-center">
        <CardTitle className="text-2xl font-bold tracking-tight text-slate-900">
          Tạo tài khoản
        </CardTitle>
        <CardDescription className="text-slate-500">
          Tài khoản học sinh mặc định — có thể đăng ký làm Giáo viên bất kỳ lúc nào
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <Button
          type="button"
          variant="outline"
          className="w-full min-h-11 gap-2.5 border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50"
          onClick={handleGoogleSignup}
          disabled={isGoogleLoading || isSubmitting}
        >
          {isGoogleLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
          )}
          Đăng ký nhanh với Google
        </Button>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-slate-400">Hoặc bằng Email</span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reg-fullname">Họ và tên</Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="reg-fullname"
                type="text"
                autoComplete="name"
                placeholder="Nguyễn Minh Anh"
                className="min-h-11 pl-9"
                {...register("fullName")}
              />
            </div>
            {errors.fullName && (
              <p className="text-xs text-rose-600">{errors.fullName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-email">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="min-h-11 pl-9"
                {...register("email")}
              />
            </div>
            {errors.email && (
              <p className="text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-password">Mật khẩu</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                placeholder="Tối thiểu 6 ký tự"
                className="min-h-11 pl-9"
                {...register("password")}
              />
            </div>
            {errors.password && (
              <p className="text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-confirm">Xác nhận mật khẩu</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="reg-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu"
                className="min-h-11 pl-9"
                {...register("confirmPassword")}
              />
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-rose-600">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
            disabled={isSubmitting || isGoogleLoading}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Đang tạo tài khoản...
              </>
            ) : (
              "Tạo tài khoản"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex justify-center border-t border-slate-100 pt-4 text-sm text-slate-600">
        Đã có tài khoản?{" "}
        <Link
          href={loginHref}
          className="ml-1.5 font-medium text-emerald-600 hover:text-emerald-700 hover:underline"
        >
          Đăng nhập
        </Link>
      </CardFooter>
    </Card>
  );
}
