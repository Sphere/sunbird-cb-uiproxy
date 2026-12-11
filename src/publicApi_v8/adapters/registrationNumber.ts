// The registration (RN/RM) number is printed on the certificate. The certificate signer
// parses the credential as JSON, and a raw TAB or newline in any value makes it invalid:
// the certificate generator then fails on that event and every certificate queued behind
// it waits. Council SSO feeds have sent values such as "\t XXIX-29621".
// Clean the value before it is saved: control characters become spaces, runs of spaces
// collapse to one, and the ends are trimmed. undefined and null pass through unchanged.

// tslint:disable-next-line: no-any
export function cleanRegNumber(value: any): any {
  if (value === undefined || value === null) {
    return value
  }
  return String(value)
    // tslint:disable-next-line: no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim()
}
