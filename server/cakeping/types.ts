export interface UserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface GuildConfigRecord {
  id: number;
  ownerUid: string;
  guildId: string;
  guildName: string;
  notificationChannelId: string;
  notificationChannelName: string;
  upcomingChannelId: string | null;
  upcomingChannelName: string | null;
  upcomingDaysBefore: number;
  dayOfHour: number;
  defaultTimezoneOffset: number;
  defaultTimezoneLabel: string;
  dayOfTemplate: string;
  upcomingTemplate: string;
  mentionEveryone: boolean;
  isActive: boolean;
  submissionSlug: string | null;
  submissionEnabled: boolean;
  requireApproval: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface BirthdayRecord {
  id: number;
  guildConfigId: number;
  discordUserId: string | null;
  username: string;
  nickname: string | null;
  normalizedUsername: string;
  birthMonth: number;
  birthDay: number;
  birthYear: number | null;
  timezoneOffset: number;
  timezoneLabel: string;
  notes: string | null;
  source: string;
  lastNotifiedUpcomingYear: number | null;
  lastNotifiedDayOfYear: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BirthdaySubmissionRecord {
  id: number;
  guildConfigId: number;
  discordUserId: string | null;
  username: string;
  nickname: string | null;
  normalizedUsername: string;
  birthMonth: number;
  birthDay: number;
  birthYear: number | null;
  timezoneOffset: number;
  timezoneLabel: string;
  notes: string | null;
  status: string;
  submittedAt: Date;
  reviewedAt: Date | null;
}

export interface NotificationDeliveryRecord {
  id: number;
  guildConfigId: number;
  birthdayId: number | null;
  username: string;
  notificationType: string;
  channelId: string;
  channelName: string;
  messageContent: string;
  status: string;
  errorMessage: string | null;
  sentAt: Date;
}

export interface ServiceLogRecord {
  id: number;
  ownerUid: string | null;
  level: string;
  service: string;
  action: string;
  message: string;
  metadata: string | null;
  durationMs: number | null;
  createdAt: Date;
}
