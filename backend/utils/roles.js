export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'TRANSPORT_MANAGER', 'BOOKING_OPERATOR', 'VIEWER'];
export const canManage = (actor, target) => actor === 'SUPER_ADMIN' || (actor === 'ADMIN' && target !== 'SUPER_ADMIN');
