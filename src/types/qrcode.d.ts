declare module "qrcode" {
  type QrOptions = {
    margin?: number;
    width?: number;
    errorCorrectionLevel?: "L" | "M" | "Q" | "H";
    color?: { dark?: string; light?: string };
  };

  interface QrCode {
    toDataURL(text: string, options?: QrOptions): Promise<string>;
  }

  const qr: QrCode;
  export default qr;
}
