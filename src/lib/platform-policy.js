import platform from '@/imported/config/platform.json';

// Identity must come from Auth.getUser(), not from request input or user metadata.
export function canManagePlan(user, isAdmin) {
    return Boolean(isAdmin && user?.email_confirmed_at &&
        user.email?.toLowerCase() === platform.administratorEmail);
}