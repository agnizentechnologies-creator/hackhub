import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export interface StudentParticipation {
  id: string;
  hackathonId: string;
  hackathonName: string;
  registrationStatus: "Registered" | "Pending" | "Waitlisted";
  participationStatus: "Active" | "Submitted" | "Completed" | "Upcoming";
  teamName?: string;
  teamMembersCount?: number;
  deadline: string;
  result?: string;
}

export interface StudentNotification {
  id: string;
  title: string;
  description: string;
  date: string;
  read: boolean;
}

export interface StudentActivitySummary {
  registered: number;
  participating: number;
  completed: number;
  achievements: number;
}

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
}

/**
 * Fetches recent notifications for the signed-in student from `public.notifications`.
 * Gracefully falls back to an empty array if policies have not been applied yet.
 */
async function fetchStudentNotifications(): Promise<StudentNotification[]> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return [];

  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, message, created_at, is_read")
    .eq("recipient_id", userData.user.id)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error || !data) {
    return [];
  }

  return (data as NotificationRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.message,
    date: row.created_at,
    read: Boolean(row.is_read),
  }));
}

export function useStudentActivity(enabled: boolean) {
  const notificationsQuery = useQuery({
    queryKey: ["student", "notifications"],
    queryFn: fetchStudentNotifications,
    enabled,
  });

  const notifications = notificationsQuery.data ?? [];
  const unreadCount = notifications.filter((item) => !item.read).length;

  return {
    notifications,
    unreadCount,
    isLoading: notificationsQuery.isLoading,
  };
}
