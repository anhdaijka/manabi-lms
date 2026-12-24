"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { requestJoinClassroomAction } from "@/lib/actions/classrooms";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface JoinClassroomClientProps {
  inviteCode: string;
  classroom: {
    classroom_id: string;
    classroom_name: string;
    course_title: string;
    workspace_name: string;
    require_approval: boolean;
  };
  isAuthenticated: boolean;
  existingStatus: "pending" | "active" | "archived" | null;
}

export function JoinClassroomClient({
  inviteCode,
  classroom,
  isAuthenticated,
  existingStatus,
}: JoinClassroomClientProps) {
  const router = useRouter();
  const [status, setStatus] = useState(existingStatus);
  const [isJoining, setIsJoining] = useState(false);

  async function handleJoin() {
    setIsJoining(true);
    try {
      const res = await requestJoinClassroomAction(inviteCode);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setStatus(res.data.status);
      if (res.data.status === "active") {
        toast.success("Bạn đã tham gia lớp học thành công!");
        router.push(`/learn/classrooms/${res.data.classroomId}`);
      } else {
        toast.success("Đã gửi yêu cầu vào lớp! Vui lòng chờ giáo viên duyệt.");
      }
    } finally {
      setIsJoining(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-border bg-card shadow-sm">
      <CardHeader className="text-center space-y-2">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
          <GraduationCap className="h-6 w-6" />
        </span>
        <CardTitle className="text-xl font-bold text-foreground">
          {classroom.classroom_name}
        </CardTitle>
        <CardDescription>
          Giáo trình: <strong>{classroom.course_title}</strong>
          <br />
          Giáo viên / Trung tâm: <strong>{classroom.workspace_name}</strong>
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg border border-border bg-muted/50 p-3 text-center text-xs text-muted-foreground">
          Mã lớp:{" "}
          <span className="font-mono font-bold text-foreground tracking-wider">
            {inviteCode.toUpperCase()}
          </span>
        </div>

        {status === "active" && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-center text-sm text-emerald-800 dark:text-emerald-300 space-y-1">
            <CheckCircle2 className="h-5 w-5 mx-auto text-emerald-600" />
            <p className="font-semibold">Bạn đã là học viên của lớp này</p>
          </div>
        )}

        {status === "pending" && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-center text-sm text-amber-900 dark:text-amber-300 space-y-1">
            <Clock className="h-5 w-5 mx-auto text-amber-600" />
            <p className="font-semibold">Đang chờ giáo viên duyệt</p>
            <p className="text-xs">
              Sau khi giáo viên xác nhận, lớp học sẽ xuất hiện trong Cổng Học
              sinh.
            </p>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-col gap-2">
        {!isAuthenticated ? (
          <Link
            href={`/login?redirect=${encodeURIComponent(`/join/${inviteCode}`)}`}
            className={cn(
              buttonVariants(),
              "w-full min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            Đăng nhập để tham gia lớp
          </Link>
        ) : status === "active" ? (
          <Link
            href={`/learn/classrooms/${classroom.classroom_id}`}
            className={cn(
              buttonVariants(),
              "w-full min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            Vào lớp học ngay →
          </Link>
        ) : status === "pending" ? (
          <Link
            href="/learn"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "w-full min-h-11"
            )}
          >
            Về Cổng Học sinh
          </Link>
        ) : (
          <Button
            type="button"
            disabled={isJoining}
            onClick={() => void handleJoin()}
            className="w-full min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {isJoining && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {classroom.require_approval
              ? "Gửi yêu cầu vào lớp"
              : "Tham gia lớp học ngay"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
