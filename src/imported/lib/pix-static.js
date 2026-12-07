// Builds an amount-free Banco Central BR Code from ASCII merchant fields.
export function staticPixBrCode({ key, merchantName, merchantCity }) {
  const tlv = (tag, value) => tag + String(value.length).padStart(2, '0') + value;
  const value =
    tlv('00', '01') +
    tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', key)) +
    tlv('52', '0000') + tlv('53', '986') + tlv('58', 'BR') +
    tlv('59', merchantName) + tlv('60', merchantCity) +
    tlv('62', tlv('05', '***')) + '6304';
  let crc = 0xffff;
  for (const char of value) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff);
  }
  return value + crc.toString(16).toUpperCase().padStart(4, '0');
}
