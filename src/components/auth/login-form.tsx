"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Mail, Lock } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { getClientAppOrigin } from "@/lib/constants/site";
import { sanitizeRedirectPath } from "@/lib/utils/redirect";
import { getPostAuthDestination } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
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

const LoginSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ."),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự."),
});

type LoginValues = z.infer<typeof LoginSchema>;

interface LoginFormProps {
  redirectTo?: string;
  initialError?: string;
}

export function LoginForm({ redirectTo, initialError }: LoginFormProps) {
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const safeRedirect = redirectTo ? sanitizeRedirectPath(redirectTo) : undefined;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function resolveDestination(
    supabase: ReturnType<typeof createClient>,
    userId: string
  ): Promise<string> {
    if (safeRedirect) return safeRedirect;
    try {
      const [profileRes, membershipRes, enrollmentRes, adminRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("default_portal")
          .eq("id", userId)
          .maybeSingle(),
        supabase
          .from("workspace_members")
          .select("workspace_id", { count: "exact", head: true })
          .eq("user_id", userId),
        supabase
          .from("enrollments")
          .select("id", { count: "exact", head: true })
          .eq("student_id", userId),
        supabase.rpc("is_platform_admin"),
      ]);

      const hasWorkspace = (membershipRes.count ?? 0) > 0;
      const hasEnrollment = (enrollmentRes.count ?? 0) > 0;
      const isPlatformAdmin = !adminRes.error && adminRes.data === true;

      if (!hasWorkspace && !hasEnrollment) {
        return isPlatformAdmin ? "/admin" : "/learn";
      }
      if (hasWorkspace && !hasEnrollment) return "/studio";
      if (!hasWorkspace && hasEnrollment) return "/learn";
      return profileRes.data?.default_portal === "studio" ? "/studio" : "/learn";
    } catch {
      try {
        return await getPostAuthDestination();
      } catch {
        return "/learn";
      }
    }
  }

  async function onSubmit(values: LoginValues) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      toast.error(
        error.message.includes("Invalid login credentials")
          ? "Email hoặc mật khẩu chưa chính xác."
          : error.message
      );
      return;
    }

    toast.success("Đăng nhập thành công!");
    const target = data.user
      ? await resolveDestination(supabase, data.user.id)
      : safeRedirect ?? "/learn";
    window.location.assign(target);
  }

  async function handleGoogleLogin() {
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
      toast.error("Đã xảy ra lỗi khi đăng nhập bằng Google.");
      setIsGoogleLoading(false);
    }
  }

  const registerHref = safeRedirect
    ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
    : "/register";

  return (
    <Card className="w-full max-w-md border-border bg-card shadow-sm">
      <CardHeader className="space-y-1.5 text-center">
        <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
          Đăng nhập
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          Chào mừng trở lại với ManabiLMS
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {initialError === "oauth_callback_failed" && (
          <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/50 px-3 py-2.5 text-sm text-rose-700 dark:text-rose-200">
            Đăng nhập Google không thành công hoặc đã hết hạn. Vui lòng thử lại.
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full min-h-11 gap-2.5 border-border bg-background font-medium text-foreground hover:bg-muted"
          onClick={handleGoogleLogin}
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
          Tiếp tục với Google
        </Button>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">Hoặc bằng Email</span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="min-h-11 pl-9"
                {...register("email")}
              />
            </div>
            {errors.email && (
              <p className="text-xs text-rose-500">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">Mật khẩu</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="min-h-11 pl-9"
                {...register("password")}
              />
            </div>
            {errors.password && (
              <p className="text-xs text-rose-500">{errors.password.message}</p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full min-h-11"
            disabled={isSubmitting || isGoogleLoading}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Đang đăng nhập...
              </>
            ) : (
              "Đăng nhập"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex justify-center border-t border-border pt-4 text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link
          href={registerHref}
          className="ml-1.5 font-medium text-primary hover:underline"
        >
          Đăng ký miễn phí
        </Link>
      </CardFooter>
    </Card>
  );
}
