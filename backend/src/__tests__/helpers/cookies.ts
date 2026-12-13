/** Extract `name=value` pairs from a supertest `set-cookie` header. */
export function cookieHeader(
  setCookie: string[] | undefined,
  names?: string[],
): string {
  if (!setCookie) {
    return "";
  }
  return setCookie
    .map((cookie) => cookie.split(";")[0] ?? "")
    .filter((pair) => !names || names.some((name) => pair.startsWith(`${name}=`)))
    .join("; ");
}

export function findSetCookie(
  setCookie: string[] | undefined,
  name: string,
): string | undefined {
  return setCookie?.find((cookie) => cookie.startsWith(`${name}=`));
}

export function cookieValue(
  setCookie: string[] | undefined,
  name: string,
): string | undefined {
  const pair = findSetCookie(setCookie, name)?.split(";")[0];
  return pair ? pair.split("=").slice(1).join("=") : undefined;
}
