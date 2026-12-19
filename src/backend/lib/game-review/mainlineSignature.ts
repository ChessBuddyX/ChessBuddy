
export async function createMainlineSignature(
    signaturePayload: string,
): Promise<string> {
    const encoded = new TextEncoder().encode(
        signaturePayload,
    );

    const hash = await window.crypto.subtle.digest(
        "SHA-256",
        encoded,
    );

    return Array.from(new Uint8Array(hash))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}
