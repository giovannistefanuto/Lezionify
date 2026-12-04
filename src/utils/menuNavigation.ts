export const MENU_NAVIGATION = 'lezionify:menu-navigation'
export function announceMenuNavigation() { window.dispatchEvent(new Event(MENU_NAVIGATION)) }
