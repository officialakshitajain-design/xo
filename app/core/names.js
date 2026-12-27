// People are called by more than one name: "Mummy" and "Mom" are the same person.
const SAME = [
  ['mom', 'mum', 'mummy', 'mumma', 'mommy', 'maa', 'mother', 'ammi', 'aai'],
  ['dad', 'daddy', 'papa', 'father', 'pitaji', 'abbu'],
  ['brother', 'bhai', 'bhaiya'],
  ['sister', 'behen', 'didi'],
];

// One plain form for every name a person may be called by.
export function personKey(name) {
  const plain = String(name).toLowerCase().replace(/^(?:my|meri|mere|mera|apni|apne)\s+/, '').replace(/\s+(?:ji)$/, '').trim();
  return SAME.find((names) => names.includes(plain))?.[0] ?? plain;
}

// The saved contact somebody means: the exact name first, then another name for the same person.
export const findContact = (contacts, name) => contacts.find((c) => c.text.toLowerCase() === name.toLowerCase()) ?? contacts.find((c) => personKey(c.text) === personKey(name));
