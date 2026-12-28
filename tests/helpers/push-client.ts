import { createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto';

/** Plays the browser's side of Web Push with Node's own crypto, independent of the Worker code. */
export function createPushClient(endpoint = 'https://fcm.googleapis.com/fcm/send/device-1') {
  const ecdh = createECDH('prime256v1');
  const publicKey = ecdh.generateKeys();
  const auth = randomBytes(16);

  function decrypt(message: Uint8Array): string {
    const data = Buffer.from(message);
    const salt = data.subarray(0, 16);
    const keyLength = data[20];
    const serverPublic = data.subarray(21, 21 + keyLength);
    const body = data.subarray(21 + keyLength);
    const shared = ecdh.computeSecret(serverPublic);
    const info = Buffer.concat([Buffer.from('WebPush: info\0'), publicKey, serverPublic]);
    const ikm = Buffer.from(hkdfSync('sha256', shared, auth, info, 32));
    const key = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
    const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
    const decipher = createDecipheriv('aes-128-gcm', key, nonce);
    decipher.setAuthTag(body.subarray(-16));
    const plain = Buffer.concat([decipher.update(body.subarray(0, -16)), decipher.final()]);
    return plain.subarray(0, plain.lastIndexOf(2)).toString('utf8');
  }

  return { endpoint, keys: { p256dh: publicKey.toString('base64url'), auth: auth.toString('base64url') }, decrypt };
}
