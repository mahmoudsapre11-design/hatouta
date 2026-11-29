export type Role = 'parent' | 'school_admin' | 'editor' | 'narrator' | 'admin';

export interface User { id: number; email: string; name: string; role: Role; phone: string | null; locale: 'ar' | 'en'; isBanned?: boolean; createdAt?: string }
export interface Meta { total: number; page: number; limit: number; totalPages: number }
export interface Interest { id: number; name: string; nameEn?: string | null }
export interface Category { id: number; name: string; nameEn?: string | null; kind: 'theme' | 'value' }
export interface Child { id: number; name: string; birthYear: number; gender: 'boy' | 'girl' | null; city: string | null; bestFriendName: string | null; petName: string | null; petType: string | null; interests: Interest[] }
export interface Template { id: number; title: string; summary: string; ageMin: number; ageMax: number; durationMin: number; category: Category }
export interface Narrator { id: number; displayName: string; bio: string | null; dialect: string | null; samplePath: string | null; ratingSum: number; ratingCount: number; completedCount: number }
export interface Music { id: number; name: string; mood: string; filePath: string }
export interface Plan { id: number; code: string; kind: 'single_story' | 'subscription' | 'school_package' | 'print_card'; name: string; description: string | null; price: string; storiesIncluded: number; periodDays: number | null; isActive?: boolean }
export interface RequestRow { id: number; status: string; durationMinutes: number; createdAt: string; submittedAt: string | null; dedication?: string | null; child: { id: number; name: string } | null; classroom: { id: number; name: string } | null; template: { id: number; title: string }; narrator: { id: number; displayName: string }; music: { id: number; name: string } | null; story: { id: number; status: string } | null; scriptText?: string | null }
export interface Story { id: number; title: string; durationSeconds: number; coverUrl: string | null; audioUrl: string; publishedAt: string | null; child: { id: number; name: string } | null; myRating: number | null; script?: string | null; dedication?: string | null; narrator?: { id: number; displayName: string }; music?: string | null }
export interface OrderRow { id: number; status: string; total: string; currency: string; createdAt: string; paidAt: string | null; items: { id: number; quantity: number; unitPrice: string; lineTotal: string; plan: { id: number; code: string; name: string; kind: string } }[] }
export interface Address { id: number; recipientName: string; phone: string; country: string; city: string; line1: string; postalCode: string | null }
export interface Subscription { id: number; status: string; currentPeriodEnd: string; cancelAtPeriodEnd: boolean; child: { id: number; name: string }; plan: { id: number; name: string }; narrator: { id: number; displayName: string } | null; category: { id: number; name: string } | null; deliveries: { periodMonth: string; status: string; requestId: number | null }[] }
export interface Gift { id: number; code: string; recipientName: string; recipientEmail: string | null; message: string | null; status: string; expiresAt: string; redeemedAt: string | null; plan: { name: string; kind: string } }
export interface PrintCard { id: number; quantity: number; status: string; trackingNo: string | null; scanCount: number; revokedAt: string | null; createdAt: string; story: { id: number; title: string }; address: { id: number; recipientName: string; city: string; country: string } }
export interface Notice { id: number; type: string; title: string; body: string | null; readAt: string | null; createdAt: string }
export interface DeviceSession { id: string; device: string | null; ip: string | null; createdAt: string; lastActiveAt: string; current: boolean }
export interface School { id: number; name: string; type: 'school' | 'nursery'; city: string | null; status: string; classrooms: { id: number; name: string; grade: string | null }[]; owner?: { name: string; email: string } }
