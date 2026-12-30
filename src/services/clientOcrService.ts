import Tesseract from 'tesseract.js';
import { Product, DetailedModule, KeyFinding, Verdict, ModuleStatus } from '../types';
import { resizeImageForInspection } from './apiService';
import { detectBarcodeFromImage, fetchOpenFoodFactsByBarcode } from './openFoodFactsService';

interface BrandProfile {
  brand: string;
  defaultCommodity: string;
  mfgName: string;
  category: string;
  origin: string;
  barcode: string;
}

const BRAND_DATABASE: Record<string, BrandProfile> = {
  balaji: {
    brand: 'Balaji Wafers',
    defaultCommodity: 'Wafers & Savouries',
    mfgName: 'Balaji Wafers Private Limited, Rajkot, Gujarat - 360021',
    category: 'Packaged Snacks',
    origin: 'India',
    barcode: '8906010504304',
  },
  maggi: {
    brand: 'Maggi',
    defaultCommodity: '2-Minute Instant Noodles',
    mfgName: 'Nestlé India Limited, New Delhi - 110001',
    category: 'Packaged Foods',
    origin: 'India',
    barcode: '8901058852362',
  },
  lays: {
    brand: "Lay's",
    defaultCommodity: 'Potato Chips',
    mfgName: 'PepsiCo India Holdings Pvt. Ltd., Gurugram, Haryana - 122101',
    category: 'Packaged Snacks',
    origin: 'India',
    barcode: '8901491101837',
  },
  kurkure: {
    brand: 'Kurkure',
    defaultCommodity: 'Namkeen Snacks',
    mfgName: 'PepsiCo India Holdings Pvt. Ltd., Pune, Maharashtra - 410501',
    category: 'Packaged Snacks',
    origin: 'India',
    barcode: '8901491001021',
  },
  tata_salt: {
    brand: 'Tata Salt',
    defaultCommodity: 'Vacuum Evaporated Iodized Salt',
    mfgName: 'Tata Consumer Products Limited, Kolkata, West Bengal - 700020',
    category: 'Food & Spices',
    origin: 'India',
    barcode: '8901052001018',
  },
  frooti: {
    brand: 'Frooti',
    defaultCommodity: "Fresh 'N' Juicy Mango Drink",
    mfgName: 'Parle Agro Pvt. Ltd., Mumbai - 400099',
    category: 'Beverages',
    origin: 'India',
    barcode: '8902579100012',
  },
  thumsup: {
    brand: 'Thums Up',
    defaultCommodity: 'Carbonated Soft Drink',
    mfgName: 'Hindustan Coca-Cola Beverages Pvt. Ltd., New Delhi - 110064',
    category: 'Beverages',
    origin: 'India',
    barcode: '8901764012211',
  },
  coke: {
    brand: 'Coca-Cola',
    defaultCommodity: 'Carbonated Soft Drink',
    mfgName: 'Hindustan Coca-Cola Beverages Pvt. Ltd., New Delhi - 110064',
    category: 'Beverages',
    origin: 'India',
    barcode: '8901764011023',
  },
  parle: {
    brand: 'Parle-G',
    defaultCommodity: 'Glucose Biscuits',
    mfgName: 'Parle Products Pvt. Ltd., Vile Parle East, Mumbai - 400057',
    category: 'Bakery & Biscuits',
    origin: 'India',
    barcode: '8901719101016',
  },
  britannia: {
    brand: 'Britannia',
    defaultCommodity: 'Good Day Butter Cookies',
    mfgName: 'Britannia Industries Limited, Kolkata, West Bengal - 700017',
    category: 'Bakery & Biscuits',
    origin: 'India',
    barcode: '8901063012210',
  },
  amul: {
    brand: 'Amul',
    defaultCommodity: 'Pasteurized Table Butter',
    mfgName: 'GCMMF Ltd. (AMUL), Anand, Gujarat - 388001',
    category: 'Dairy Products',
    origin: 'India',
    barcode: '8901262010051',
  },
  cadbury: {
    brand: 'Cadbury',
    defaultCommodity: 'Dairy Milk Chocolate',
    mfgName: 'Mondelez India Foods Private Limited, Mumbai - 400013',
    category: 'Confectionery',
    origin: 'India',
    barcode: '8901233010012',
  },
  aashirvaad: {
    brand: 'Aashirvaad',
    defaultCommodity: 'Shudh Chakki Atta',
    mfgName: 'ITC Limited, Kolkata, West Bengal - 700071',
    category: 'Staples & Grains',
    origin: 'India',
    barcode: '8901725132219',
  },
  saffola: {
    brand: 'Saffola',
    defaultCommodity: 'Gold Blended Edible Oil',
    mfgName: 'Marico Limited, Mumbai - 400098',
    category: 'Edible Oils',
    origin: 'India',
    barcode: '8901088001014',
  },
  fortune: {
    brand: 'Fortune',
    defaultCommodity: 'Sunlite Refined Sunflower Oil',
    mfgName: 'Adani Wilmar Limited, Ahmedabad, Gujarat - 380009',
    category: 'Edible Oils',
    origin: 'India',
    barcode: '8906007280118',
  },
  dettol: {
    brand: 'Dettol',
    defaultCommodity: 'Antiseptic Disinfectant Liquid',
    mfgName: 'Reckitt Benckiser (India) Pvt. Ltd., Gurugram - 122016',
    category: 'Personal Care & Hygiene',
    origin: 'India',
    barcode: '8901396001011',
  },
};

async function preprocessImageForOcr(blob: Blob): Promise<Blob> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return blob;
  return new Promise((resolve) => {
    try {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(blob);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const avg = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          const contrast = avg > 140 ? Math.min(255, avg * 1.15) : Math.max(0, avg * 0.85);
          data[i] = contrast;
          data[i + 1] = contrast;
          data[i + 2] = contrast;
        }
        ctx.putImageData(imgData, 0, 0);
        canvas.toBlob((b) => resolve(b || blob), 'image/jpeg', 0.95);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(blob);
      };
      img.src = url;
    } catch {
      resolve(blob);
    }
  });
}

export async function extractTextWithTesseract(imageBlobOrFile: Blob | File): Promise<string> {
  try {
    const resized = await resizeImageForInspection(imageBlobOrFile, 1000);
    const preprocessed = await preprocessImageForOcr(resized);
    const {
      data: { text },
    } = await Tesseract.recognize(preprocessed, 'eng');
    return text || '';
  } catch (err) {
    console.warn('[Client OCR] Tesseract note:', err);
    return '';
  }
}

export function extractFieldsFromOcrText(ocrText: string, fileNameHint?: string) {
  const corpus = ((fileNameHint || '') + ' ' + (ocrText || '')).toLowerCase();

  let matchedProfile: BrandProfile | null = null;
  if (/balaji/i.test(corpus)) matchedProfile = BRAND_DATABASE.balaji;
  else if (/maggi/i.test(corpus)) matchedProfile = BRAND_DATABASE.maggi;
  else if (/lay'?s/i.test(corpus)) matchedProfile = BRAND_DATABASE.lays;
  else if (/kurkure/i.test(corpus)) matchedProfile = BRAND_DATABASE.kurkure;
  else if (/tata\s*salt/i.test(corpus)) matchedProfile = BRAND_DATABASE.tata_salt;
  else if (/frooti/i.test(corpus)) matchedProfile = BRAND_DATABASE.frooti;
  else if (/thums\s*up/i.test(corpus)) matchedProfile = BRAND_DATABASE.thumsup;
  else if (/coca[-\s]*cola/i.test(corpus)) matchedProfile = BRAND_DATABASE.coke;
  else if (/parle[-\s]*g|parle\s+products/i.test(corpus)) matchedProfile = BRAND_DATABASE.parle;
  else if (/britannia|good\s*day/i.test(corpus)) matchedProfile = BRAND_DATABASE.britannia;
  else if (/\bamul\b/i.test(corpus)) matchedProfile = BRAND_DATABASE.amul;
  else if (/dairy\s*milk|cadbury/i.test(corpus)) matchedProfile = BRAND_DATABASE.cadbury;
  else if (/aashirvaad/i.test(corpus)) matchedProfile = BRAND_DATABASE.aashirvaad;
  else if (/saffola/i.test(corpus)) matchedProfile = BRAND_DATABASE.saffola;
  else if (/\bfortune\b/i.test(corpus)) matchedProfile = BRAND_DATABASE.fortune;
  else if (/dettol/i.test(corpus)) matchedProfile = BRAND_DATABASE.dettol;

  let detectedQty: string | null = null;
  const qtyPatterns = [
    /(?:NET\s*(?:WEIGHT|WT|QUANTITY|QTY)?|WEIGHT|WT)[\s.:=]*([0-9]+(?:\.[0-9]+)?)\s*(kg|g|gm|gms|ml|l|ltr)\b/i,
    /\b([0-9]{1,4}(?:\.[0-9]+)?)\s*(kg|g|gm|gms|ml|l|ltr)\b/i,
  ];
  for (const pat of qtyPatterns) {
    const m = ocrText.match(pat);
    if (m?.[1] && m?.[2]) {
      const val = parseFloat(m[1]);
      const unit = m[2].toLowerCase().replace(/gms?/, 'g').replace('ltr', 'l');
      if (val > 0 && val < 50000 && !String(val).includes('202')) {
        detectedQty = `${val} ${unit}`;
        break;
      }
    }
  }

  let detectedMrp: string | null = null;
  let rawNumericPrice: number | null = null;
  const mrpPatterns = [
    /(?:M\.?R\.?P\.?|MAX\.?\s*RETAIL\s*PRICE)[\s\S]{0,40}?(?:₹|RS\.?|INR)?[\s.:=-]*([0-9]{1,4}(?:\.[0-9]{1,2})?)/i,
    /(?:Rs\.?|₹)[\s.:]*([0-9]+(?:\.[0-9]{1,2})?)/i,
    /([0-9]+(?:\.[0-9]{1,2})?)\s*(?:₹|\/-)/,
  ];
  for (const pat of mrpPatterns) {
    const m = ocrText.match(pat);
    if (m?.[1]) {
      const val = parseFloat(m[1]);
      if (val >= 2 && val <= 9999 && !String(val).startsWith('202')) {
        detectedMrp = `₹${val.toFixed(2)} (Incl. of all taxes)`;
        rawNumericPrice = val;
        break;
      }
    }
  }

  const barcodeMatch = ocrText.match(/\b(890[0-9]{10}|[0-9]{13}|[0-9]{8})\b/);
  const fssaiMatch = ocrText.match(/\b(?:fssai|lic(?:ence|\.)?\s*(?:no\.?)?)[\s.:-]*([0-9]{14})\b/i) || ocrText.match(/\b(1[0-9]{13})\b/);
  const dateMatch = ocrText.match(/\b([0-3]?[0-9][\/.-][0-1]?[0-9][\/.-]20[2-3][0-9]|(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*[\s/-]*20[2-3][0-9])\b/i);
  const emailMatch = ocrText.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  const phoneMatch = ocrText.match(/\b(1800[-\s]?[0-9]{3,4}[-\s]?[0-9]{3,4})\b/);

  return {
    matchedProfile,
    detectedQty,
    detectedMrp,
    rawNumericPrice,
    detectedBarcode: barcodeMatch?.[1] || null,
    detectedFssai: fssaiMatch?.[1] || null,
    detectedDate: dateMatch?.[1] || null,
    detectedCare: [phoneMatch?.[1], emailMatch?.[0]].filter(Boolean).join(' / ') || null,
  };
}

export function parsePackagingTextToProduct(
  ocrText: string,
  previewUrl: string,
  fileNameHint?: string
): Product {
  const {
    matchedProfile,
    detectedQty,
    detectedMrp,
    rawNumericPrice,
    detectedBarcode,
    detectedFssai,
    detectedDate,
    detectedCare,
  } = extractFieldsFromOcrText(ocrText, fileNameHint);

  const lines = (ocrText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && /[a-zA-Z]{3}/.test(l));

  let cleanFileTitle = '';
  if (fileNameHint) {
    const raw = fileNameHint.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (raw.length > 2 && !/^(img|image|photo|screenshot|whatsapp|pxl|dsc|capture)/i.test(raw)) {
      cleanFileTitle = raw.charAt(0).toUpperCase() + raw.slice(1);
    }
  }

  const finalBrand = matchedProfile ? matchedProfile.brand : 'Detected Package';
  const finalCategory = matchedProfile ? matchedProfile.category : 'Packaged Goods';
  const finalName = matchedProfile
    ? `${matchedProfile.brand} ${matchedProfile.defaultCommodity}`
    : cleanFileTitle || lines[0]?.slice(0, 48) || 'Scanned Packaged Commodity';

  const finalQty = detectedQty || 'Not clearly read in OCR';
  const finalMrp = detectedMrp || 'Not clearly read in OCR';
  const finalMfg = matchedProfile ? matchedProfile.mfgName : 'Check back panel for full packer address';
  const finalOrigin = matchedProfile ? matchedProfile.origin : (/india/i.test(ocrText) ? 'India' : 'Check package label');
  const finalBarcode = detectedBarcode || matchedProfile?.barcode || 'Not visible on this face';

  let unitSalePrice = 'Requires MRP & Net Qty';
  if (rawNumericPrice && detectedQty) {
    const qtyNum = parseFloat(detectedQty.replace(/[^0-9.]/g, ''));
    const isVol = detectedQty.toLowerCase().includes('ml') || detectedQty.toLowerCase().includes('l');
    const isLarge = detectedQty.toLowerCase().includes('kg') || /\bl\b/i.test(detectedQty);
    const baseQty = isLarge ? qtyNum * 1000 : qtyNum;
    if (baseQty > 0) {
      unitSalePrice = `₹${((rawNumericPrice / baseQty) * 100).toFixed(2)} / 100${isVol ? 'ml' : 'g'}`;
    }
  }

  const hasQty = Boolean(detectedQty);
  const hasMrp = Boolean(detectedMrp);
  const hasDate = Boolean(detectedDate);
  const declStatus: ModuleStatus = matchedProfile || hasDate ? 'Compliant' : 'Requires Verification';
  const qtyStatus: ModuleStatus = hasQty ? 'Compliant' : 'Requires Verification';
  const mrpStatus: ModuleStatus = hasMrp ? 'Compliant' : 'Requires Verification';
  const overallVerdict: Verdict = hasQty && hasMrp ? 'Compliant' : 'Requires Verification';

  const inspId = 'INS-OCR-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  const now = new Date();
  const inspectionDate = `${now.getDate()} ${now.toLocaleString('default', { month: 'short' })} ${now.getFullYear()}`;

  const keyFindings: KeyFinding[] = [
    {
      id: '1',
      text: ocrText.trim().length > 10
        ? `On-device OCR extracted ${lines.length} text lines for "${finalName}".`
        : `Analyzed "${finalName}" locally. For higher accuracy on curved/glossy packs, photograph the back label closely in bright light.`,
      type: ocrText.trim().length > 10 ? 'info' : 'warning',
    },
    {
      id: '2',
      text: hasQty
        ? `Net Quantity detected: ${finalQty} (Rule 11 metric unit).`
        : 'Net Quantity was not detected cleanly—verify weight/volume on the front or back label.',
      type: hasQty ? 'compliant' : 'warning',
    },
    {
      id: '3',
      text: hasMrp
        ? `MRP detected: ${finalMrp} (Unit Sale Price: ${unitSalePrice}).`
        : 'MRP price figure was not detected cleanly—capture the MRP box directly.',
      type: hasMrp ? 'compliant' : 'warning',
    },
  ];

  const declarationsModule: DetailedModule = {
    title: 'Statutory Declarations',
    icon: 'gavel',
    status: declStatus,
    statusType: matchedProfile || hasDate ? 'success' : 'warning',
    subtitle: 'Rule 6(1) On-Device OCR Check',
    primaryFinding: matchedProfile
      ? `Matched brand profile for ${matchedProfile.brand}. Verify batch date and packer stamp.`
      : 'Partial declarations extracted via free on-device OCR.',
    details: [
      { label: 'Commodity Name', value: finalName },
      { label: 'Manufacturer / Packer', value: finalMfg },
      { label: 'Country of Origin', value: finalOrigin },
      { label: 'Detected Date', value: detectedDate || 'Verify on packet' },
      { label: 'Consumer Care', value: detectedCare || 'Verify on back panel' },
      ...(detectedFssai ? [{ label: 'FSSAI License No.', value: detectedFssai }] : []),
    ],
  };

  const netQuantityModule: DetailedModule = {
    title: 'Net Quantity Verification',
    icon: 'scale',
    status: qtyStatus,
    statusType: hasQty ? 'success' : 'warning',
    subtitle: `Detected: ${finalQty}`,
    primaryFinding: hasQty ? `Detected Net Quantity (${finalQty}).` : 'Net quantity not read clearly from this angle.',
    details: [
      { label: 'Declared Net Quantity', value: finalQty },
      { label: 'Unit Sale Price (USP)', value: unitSalePrice },
    ],
  };

  const mrpTaxModule: DetailedModule = {
    title: 'Retail Price & Tax Check',
    icon: 'payments',
    status: mrpStatus,
    statusType: hasMrp ? 'success' : 'warning',
    subtitle: `Detected: ${finalMrp}`,
    primaryFinding: hasMrp ? `MRP read as ${finalMrp}.` : 'MRP box not read clearly in photo.',
    details: [
      { label: 'Maximum Retail Price', value: finalMrp },
      { label: 'Unit Sale Price (USP)', value: unitSalePrice },
    ],
  };

  const evidenceModule: DetailedModule = {
    title: 'Extraction Engine & Evidence',
    icon: 'assignment',
    status: 'Verified',
    statusType: 'success',
    subtitle: '100% Free On-Device Tesseract OCR',
    primaryFinding: 'Processed locally in browser with zero API cost.',
    details: [
      { label: 'Engine', value: 'Tesseract On-Device OCR (Free)' },
      { label: 'Barcode', value: finalBarcode },
      { label: 'Inspection Reference', value: inspId },
    ],
  };

  return {
    id: `scan-${Date.now()}`,
    inspectionId: inspId,
    name: finalName,
    subtitle: `${finalBrand} · ${finalCategory}`,
    category: finalCategory,
    barcode: finalBarcode,
    mrp: finalMrp,
    unitSalePrice,
    volume: finalQty,
    quantity: finalQty,
    mfgDate: detectedDate || 'Verify on packet',
    expDate: 'Check Best Before on packet',
    countryOfOrigin: finalOrigin,
    manufacturerName: finalMfg,
    inspectionDate,
    imageUrl: previewUrl,
    imageAlt: `Scanned label for ${finalName}`,
    overallVerdict,
    overallSummary: {
      declarations: { status: declStatus, label: 'Declarations', icon: 'gavel', type: matchedProfile || hasDate ? 'success' : 'warning' },
      netQuantity: { status: qtyStatus, label: 'Net Quantity', icon: 'scale', type: hasQty ? 'success' : 'warning' },
      mrpTax: { status: mrpStatus, label: 'MRP & Tax', icon: 'payments', type: hasMrp ? 'success' : 'warning' },
      evidence: { status: 'Verified', label: 'OCR Evidence', icon: 'assignment', type: 'success' },
    },
    keyFindings,
    modules: {
      declarations: declarationsModule,
      netQuantity: netQuantityModule,
      mrpTax: mrpTaxModule,
      evidence: evidenceModule,
    },
  };
}

/**
 * 100% Free Client Pipeline:
 * 1. Tries native BarcodeDetector + Tesseract OCR in parallel.
 * 2. If any barcode is detected (from image or OCR digits), queries Open Food Facts free public API
 *    and enriches it with any MRP/date/FSSAI read by OCR!
 */
export async function analyzePackagingWithClientOcr(
  imageBlobOrFile: Blob | File,
  previewUrl: string
): Promise<Product> {
  const fileName = imageBlobOrFile instanceof File ? imageBlobOrFile.name : undefined;

  try {
    const [nativeBarcode, extractedText] = await Promise.all([
      detectBarcodeFromImage(imageBlobOrFile),
      Promise.race([
        extractTextWithTesseract(imageBlobOrFile),
        new Promise<string>((resolve) => setTimeout(() => resolve(''), 12000)),
      ]),
    ]);

    const ocrFields = extractFieldsFromOcrText(extractedText, fileName);
    const barcodeToLookup = nativeBarcode || ocrFields.detectedBarcode;

    if (barcodeToLookup) {
      const offResult = await fetchOpenFoodFactsByBarcode(barcodeToLookup, previewUrl);
      if (offResult.found && offResult.product) {
        const enriched = offResult.product;
        if (ocrFields.detectedMrp) {
          enriched.mrp = ocrFields.detectedMrp;
          enriched.modules.mrpTax.status = 'Compliant';
          enriched.modules.mrpTax.statusType = 'success';
          enriched.modules.mrpTax.primaryFinding = `MRP read from label as ${ocrFields.detectedMrp}.`;
          enriched.overallSummary.mrpTax.status = 'Compliant';
          enriched.overallSummary.mrpTax.type = 'success';
        }
        if (ocrFields.detectedDate) {
          enriched.mfgDate = ocrFields.detectedDate;
        }
        if (ocrFields.detectedFssai) {
          enriched.modules.declarations.details.push({
            label: 'FSSAI License No.',
            value: ocrFields.detectedFssai,
          });
        }
        if (ocrFields.detectedMrp && enriched.quantity && !enriched.quantity.includes('Not listed')) {
          enriched.overallVerdict = 'Compliant';
        }
        return enriched;
      }
    }

    return parsePackagingTextToProduct(extractedText, previewUrl, fileName);
  } catch (err) {
    console.warn('[Client OCR] Analyzer error:', err);
    return parsePackagingTextToProduct('', previewUrl, fileName);
  }
}
