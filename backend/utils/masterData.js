export const VEHICLE_TYPES = ['Audi', 'BYD', 'SUV', 'Sedan Allion', 'Sedan Axio', 'Pickup', 'Pickup Carryboy', 'X-Noah', 'Hiace', 'Coaster'];
export const WRITERS = ['SUPER_ADMIN', 'ADMIN', 'TRANSPORT_MANAGER'];
export const clean = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
export const keyOf = (s) => clean(s).toUpperCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
