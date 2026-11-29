import { useQuery } from "@tanstack/react-query";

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

/**
 * Fetches the signed-in student's participation records.
 * Returns an empty array until Supabase integration is connected.
 */
async function fetchStudentParticipations(): Promise<StudentParticipation[]> {
  return [];
}

/**
 * Fetches recent notifications for the signed-in student.
 * Returns an empty array until Supabase integration is connected.
 */
async function fetchStudentNotifications(): Promise<StudentNotification[]> {
  return [];
}

export function useStudentActivity(enabled: boolean) {
  const participationsQuery = useQuery({
    queryKey: ["student", "participations"],
    queryFn: fetchStudentParticipations,
    enabled,
  });

  const notificationsQuery = useQuery({
    queryKey: ["student", "notifications"],
    queryFn: fetchStudentNotifications,
    enabled,
  });

  const participations = participationsQuery.data ?? [];
  const notifications = notificationsQuery.data ?? [];

  const summary: StudentActivitySummary = {
    registered: participations.filter((item) => item.registrationStatus === "Registered").length,
    participating: participations.filter(
      (item) => item.participationStatus === "Active" || item.participationStatus === "Submitted",
    ).length,
    completed: participations.filter((item) => item.participationStatus === "Completed").length,
    achievements: participations.filter((item) => Boolean(item.result)).length,
  };

  const unreadCount = notifications.filter((item) => !item.read).length;

  return {
    participations,
    notifications,
    summary,
    unreadCount,
    isLoading: participationsQuery.isLoading || notificationsQuery.isLoading,
  };
}
