// Shapes of the backend's Firestore documents (as read by the mobile apps).
// Times written by clients are epoch seconds (double); server-set ones are
// Firestore Timestamps — use `toDate()` from lib/weeks for both.

export type Seconds = number
export type AnyTime = Seconds | { seconds: number; toDate?: () => Date } | null | undefined

export interface UserDoc {
  id: string
  username?: string
  fullName?: string
  profilePhotoURL?: string
  profileThumbHash?: string
  friendRequestsLocked?: boolean
}

export interface UserInfoDoc {
  lastLocation?: string
  timeLastLocationUpdated?: Seconds
  homebase?: string
  numWeeksPosted?: number
}

export type FriendStatus = 'accepted' | 'inboundRequestPending' | 'outboundRequestPending'

export interface FriendDoc {
  id: string
  status: FriendStatus
  updatedAt?: AnyTime
  hasGivenKey?: boolean
  hasReceivedKey?: boolean
  requestSeen?: boolean
  requestHidden?: boolean
  hasMutedInFeed?: boolean
  hasDisabledPostNotifications?: boolean
  inContacts?: boolean
  inboundExpiresAt?: Seconds
  mutualFriendCount?: number
  mutualIds?: string[]
}

export interface MediaDoc {
  id: string
  creatorId: string
  createdAt: Seconds
  uploadedAt: Seconds
  uploadedInCurrentWeek?: boolean
  timeZoneOffset?: number
  fullSizeURL: string
  imageWidth?: number
  imageHeight?: number
  videoURL?: string
  originalVideoURL?: string
  videoDurationSeconds?: number
  journalSlug?: string
  locationName?: string
  latitude?: number
  longitude?: number
  memoryType?: 'onThisWeek' | 'memory' | 'recap'
  memoryCreatedAt?: Seconds
  thumbHash?: string
  blurHash?: string
  publicShareSlug?: string
  taggedUsers?: string[]
  captionCommentId?: string
  repostedMediaOriginalOwner?: string
  /** client-side: where this doc lives */
  weekId?: string
  journalId?: string
}

export interface CommentDoc {
  id: string
  uid: string
  text: string
  createdAt: Seconds
  targetMediaId: string
  targetMediaURL?: string
  targetMediaCreatorId?: string
  targetMediaCreatedAt?: Seconds
  targetMediaWeekId?: string
  targetMediaJournalId?: string
  commentMedia?: { type: 'photo' | 'gif' | 'sticker'; photoURL: string; photoWidthPx?: number; photoHeightPx?: number }
}

export interface LikeDoc {
  id: string
  uid: string
  targetMediaId: string
  targetMediaCreatorId?: string
  targetMediaURL?: string
  targetMediaWeekId?: string
  targetMediaJournalId?: string
  createdAt: Seconds
}

export type ActivityRenderType =
  | 'alsoCommented'
  | 'tagSuggestion'
  | 'systemMessage'
  | 'friendRequestAccepted'
  | 'recapsAppMessage'
  | 'friendRequest'
  | 'pendingPostcardSend'
  | 'pendingPostcardSent'
  | 'taggedInMedia'
  | 'likeOnCommentMention'
  | 'commentLike'

export interface ActivityDoc {
  id: string
  createdAt: Seconds
  text: string
  uid?: string
  title?: string
  targetMediaId?: string
  targetMediaURL?: string
  targetMediaWeekId?: string
  targetMediaJournalId?: string
  targetMediaAuthorId?: string
  targetCommentId?: string
  customRenderType?: ActivityRenderType
  deeplink?: string
  externalLink?: string
}

export type Permission = 'all_members' | 'creator_only'
export type CoverFont = 'chango' | 'mondwest' | 'cedarville' | 'rader' | 'roslindale'

export interface JournalDoc {
  id: string
  name?: string
  profilePhotoURL?: string
  profileThumbHash?: string
  publicSlug?: string
  canJoinFromPublicSlug?: boolean
  coverFont?: CoverFont
  coverGradientVariant?: string
  hideCoverName?: boolean
  creatorId?: string
  createdAt?: AnyTime
  updatedAt?: AnyTime
  sharingPermission?: Permission
  editPermission?: Permission
  manageMembershipPermission?: Permission
  mediaSortOrder?: 'newest_first' | 'oldest_first'
}

export interface JournalMemberDoc {
  id: string
  isCreator?: boolean
  isAdmin?: boolean
  canShare?: boolean
  canEdit?: boolean
  canManageMembership?: boolean
}

export interface JournalNoteDoc {
  id: string
  message: string
  creatorId: string
  date: Seconds
  createdAt?: AnyTime
  updatedAt?: AnyTime
  pinnedAt?: AnyTime
}

export interface UserJournalDoc {
  id: string
  membershipStatus?: string
  pushNotificationsEnabled?: boolean
  hasMutedInFeed?: boolean
}

export interface ThreadDoc {
  id: string
  name?: string
  profilePhotoURL?: string
  creatorId?: string
  createdAt?: AnyTime
  updatedAt?: AnyTime
  canonicalThreadId?: string
}

export interface UserThreadDoc {
  id: string
  pushNotificationsEnabled?: boolean
  joinedAt?: AnyTime
  lastDeletedAt?: AnyTime
}

export type MessageType =
  | 'text'
  | 'photo'
  | 'post'
  | 'journal'
  | 'profile'
  | 'system'
  | 'became_friends'
  | 'user_left'
  | 'users_added'
  | 'deleted'
  | 'video'

export interface MessageDoc {
  id: string
  clientMessageId?: string
  senderId: string
  createdAt?: AnyTime
  clientCreatedAt?: Seconds
  text?: string
  replyToMessageId?: string
  type: MessageType
  link?: { title?: string; description?: string; url?: string; imageURL?: string }
  clientPhotoURL?: string
  photoURL?: string
  photoWidthPx?: number
  photoHeightPx?: number
  postOwnerId?: string
  postMediaId?: string
  postWeekId?: string
  postJournalId?: string
  journalId?: string
  profileUserId?: string
  users?: string[]
  /** client-side optimistic state */
  pending?: boolean
}

export interface PrivateSettings {
  pushDisabledForPosts?: boolean
  pushDisabledForLikes?: boolean
  pushDisabledForRepostedMedia?: boolean
  pushDisabledForComments?: boolean
  pushDisabledForCommentLikes?: boolean
  pushDisabledForCommentReplies?: boolean
  pushDisabledForMentions?: boolean
  pushDisabledForFriendRequests?: boolean
  pushDisabledForContactJoined?: boolean
  pushDisabledForKeys?: boolean
  pushDisabledForMessageThreadMessage?: boolean
  pushDisabledForEndOfWeekReminder?: boolean
  onThisWeekRemindersDisabled?: boolean
  onThisWeekMuted?: boolean
  advanceOnLikeDisabled?: boolean
  neighborhoodCaptionsDisabled?: boolean
  reengagementEmailsEnabled?: boolean
  notificationEmailDisabledFor?: Partial<
    Record<
      | 'taggedInPhoto'
      | 'mentionedInComment'
      | 'newDm'
      | 'friendRequest'
      | 'friendAccepted'
      | 'addedToJournal'
      | 'commentedOnPost',
      boolean
    >
  >
  timeToMutePushNotifsTill?: Seconds
  reminderFrequency?: 'daily' | 'weekly' | 'monthly' | 'never'
  unverifiedPhoneNumber?: string
  birthday?: { year: number; month: number; day: number }
  address?: { line1?: string; line2?: string; city?: string; state?: string; postalCode?: string; country?: string }
}

export interface SuggestionsDoc {
  invitedByUid?: string
  suggestions?: { uid: string; mutualFriendCount?: number; mutualFriendUids?: string[] }[]
}

export interface SecondDegreeDoc {
  secondDegreeConnections?: { uid: string; mutualFriendCount?: number; mutualIds?: string[] }[]
}

export interface SuggestedUserState {
  hiddenSuggestedFriendIDs?: string[]
}
