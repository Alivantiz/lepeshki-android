/*
 * generate-debug-keystore.mjs
 *
 * Создаёт ФИКСИРОВАННЫЙ Android debug keystore (PKCS12) с теми же параметрами,
 * что использует Android Gradle Plugin по умолчанию:
 *   alias = androiddebugkey, storepass = keypass = "android".
 *
 * Зачем: GitHub Actions при каждой сборке генерирует свой случайный
 * ~/.android/debug.keystore -> у каждого APK разная подпись -> ошибка
 * «подпись не совпадает» при обновлении. Коммитим один общий keystore и
 * подкладываем его в CI -> у всех сборок одинаковая подпись, обновление
 * ставится поверх без удаления.
 *
 * Запуск один раз:  npm run keystore   (файл debug.keystore коммитится в репо)
 */
import forge from 'node-forge';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', 'debug.keystore');
const PASSWORD = 'android';
const ALIAS = 'androiddebugkey';

if (fs.existsSync(OUT)) {
  console.log('[keystore] debug.keystore уже существует — пропускаю (удалите файл, чтобы пересоздать).');
  process.exit(0);
}

const pki = forge.pki;
console.log('[keystore] Генерация ключа RSA 2048...');
const keys = pki.rsa.generateKeyPair(2048);

const cert = pki.createCertificate();
cert.publicKey = keys.publicKey;
cert.serialNumber = '01';
cert.validity.notBefore = new Date();
cert.validity.notAfter = new Date();
cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 30); // как у debug-ключа

const attrs = [
  { name: 'commonName', value: 'Android Debug' },
  { name: 'organizationName', value: 'Android' },
  { name: 'countryName', value: 'US' },
];
cert.setSubject(attrs);
cert.setIssuer(attrs);
cert.sign(keys.privateKey, forge.md.sha256.create());

console.log('[keystore] Упаковка в PKCS12...');
const p12Asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], PASSWORD, {
  friendlyName: ALIAS,
  algorithm: '3des', // совместимо с Java KeyStore / AGP
});
const der = forge.asn1.toDer(p12Asn1).getBytes();
fs.writeFileSync(OUT, Buffer.from(der, 'binary'));

console.log(`[keystore] Готово: ${OUT}`);
console.log(`[keystore] alias=${ALIAS}, storepass=keypass=${PASSWORD}`);
