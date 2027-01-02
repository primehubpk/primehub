import { usePathname } from 'next/navigation';

/** The address the customer sees. While a page is being made it still carries its language in front. */
export const usePath = () => usePathname().replace(/^\/(?:ro|en|ur)(?=\/|$)/, '') || '/';
