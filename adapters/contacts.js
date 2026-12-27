// The phone's own contact list, where the browser has one (Chrome on Android). The phone shows it and
// hands over only the person who was tapped. XO never sees the rest.
export const canPick = (nav = navigator) => typeof nav.contacts?.select === 'function';

export async function pickNumber(nav = navigator) {
  const [person] = await nav.contacts.select(['tel'], { multiple: false });
  return person?.tel?.find(Boolean) ?? '';
}
