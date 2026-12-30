import { Product, DetailedModule, KeyFinding, Verdict, ModuleStatus } from '../types';
import { resizeImageForInspection } from './apiService';

const GROK_API_KEY_STORAGE = 'truva_grok_api_key';
const XAI_BASE_URL = 'https://api.x.ai/v1';
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

function detectProvider(key: string): {
  provider: 'groq' | 'xai';
  baseUrl: string;
  models: string[];
  label: string;
} {
  if (key.startsWith('gsk_')) {
    return {
      provider: 'groq',
      baseUrl: GROQ_BASE_URL,
      models: ['qwen/qwen3.8-27b'],
      label: 'Groq Vision (Free Tier)',
    };
  }
  return {
    provider: 'xai',
    baseUrl: XAI_BASE_URL,
    models: ['grok-2-vision-1212', 'grok-4', 'grok-4-fast-non-reasoning'],
    label: 'xAI Grok Vision',
  };
}

export function getGrokApiKey(): string | null {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem(GROK_API_KEY_STORAGE);
    if (local && local.trim().length > 10) return local.trim();
  }
  const groqEnv = (import.meta.env.VITE_GROQ_API_KEY || '').trim();
  if (groqEnv && groqEnv.length > 10) return groqEnv;
  const grokEnv = (import.meta.env.VITE_GROK_API_KEY || '').trim();
  if (grokEnv && grokEnv.length > 10) return grokEnv;
  return null;
}

export function setGrokApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  if (!key || key.trim() === '') {
    localStorage.removeItem(GROK_API_KEY_STORAGE);
  } else {
    localStorage.setItem(GROK_API_KEY_STORAGE, key.trim());
  }
}

export function hasGrokApiKey(): boolean {
  return Boolean(getGrokApiKey());
}

async function callServerVisionProxy(imageDataUrl: string, prompt: string): Promise<{ content: string; engine: string } | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    const res = await fetch('/api/vision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl, prompt }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return null;
    }
    const data = await res.json().catch(() => null);
    if (data && typeof data.content === 'string' && data.content.trim()) {
      return { content: data.content, engine: data.engine || 'Groq Vision (Server Secret)' };
    }
    return null;
  } catch {
    return null;
  }
}

export async function testGrokApiKey(customKey?: string): Promise<{ success: boolean; message: string }> {
  const explicitKey = customKey?.trim();
  if (!explicitKey) {
    // Check Vercel serverless proxy first if available
    try {
      const proxyRes = await fetch('/api/vision', { method: 'GET' });
      if (proxyRes.ok) {
        const info = await proxyRes.json().catch(() => null);
        if (info?.configured) {
          return {
            success: Boolean(info.active),
            message: info.active
              ? `${info.label || 'Server Vision'} is active (Secret key protected on server).`
              : `Server key error: ${info.message || 'Inactive'}`,
          };
        }
      }
    } catch {
      // Ignore proxy miss in local Vite dev
    }
  }

  const key = explicitKey || getGrokApiKey();
  if (!key) {
    return { success: false, message: 'No Groq (gsk_...) or xAI Grok API key configured.' };
  }

  const { baseUrl, label } = detectProvider(key);

  try {
    const res = await fetch(`${baseUrl}/models`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${key}`,
      },
    });

    if (res.ok) {
      const data = await res.json().catch(() => null);
      const count = Array.isArray(data?.data) ? data.data.length : 0;
      return {
        success: true,
        message: `${label} key is active (${count} models accessible).`,
      };
    }

    const errBody = await res.json().catch(() => null);
    const errMsg = errBody?.error?.message || errBody?.error || errBody?.message || `HTTP ${res.status}`;
    return { success: false, message: `${label} error (${res.status}): ${errMsg}` };
  } catch (err: any) {
    return { success: false, message: `Network error: ${err?.message || String(err)}` };
  }
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode image as data URL.'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

interface GrokExtractionResponse {
  name: string;
  brand: string;
  category: string;
  barcode?: string;
  mrp: string;
  mrpValue?: number;
  quantity: string;
  quantityValue?: number;
  quantityUnit?: string;
  unitSalePrice?: string;
  mfgDate?: string;
  expDate?: string;
  countryOfOrigin?: string;
  manufacturerName?: string;
  fssaiNumber?: string;
  consumerCare?: string;
  overallVerdict?: Verdict;
  keyFindings?: Array<{ id?: string; text: string; type: 'compliant' | 'warning' | 'info' }>;
  nutritionFacts?: {
    servingSize?: string;
    calories?: string;
    totalSugars?: string;
    sodium?: string;
    protein?: string;
    totalFat?: string;
  };
  declarationsCheck?: {
    mfgNamePresent?: boolean;
    netQtyStandard?: boolean;
    mrpTaxesInclusive?: boolean;
    consumerCarePresent?: boolean;
    originCountryPresent?: boolean;
    mfgDatePresent?: boolean;
  };
}

const GROK_METROLOGY_PROMPT = `
You are a Legal Metrology Inspector inspecting a real packaged commodity photo under India's Legal Metrology (Packaged Commodities) Rules, 2011.
Extract ONLY real information visible in the image. If any field is not clearly visible on the side photographed, state "Not visible on photographed side" instead of inventing fake numbers.

Return ONLY valid JSON matching this schema:
{
  "name": "Exact product name printed on package",
  "brand": "Brand name",
  "category": "Product category (e.g. Packaged Snacks, Beverages, Staples & Grains, Personal Care, Dairy)",
  "barcode": "EAN/UPC digits if visible, else Not visible",
  "mrp": "Exact MRP printed (e.g. ₹20.00 (Incl. of all taxes)) or Not visible on photographed side",
  "mrpValue": 20,
  "quantity": "Exact net weight/volume printed (e.g. 48 g, 500 ml, 1 kg) or Not visible on photographed side",
  "quantityValue": 48,
  "quantityUnit": "g",
  "unitSalePrice": "Printed USP or computed ₹/g or ₹/ml if both MRP and quantity are visible",
  "mfgDate": "Printed mfg/pkd date or Not visible",
  "expDate": "Printed expiry/best before or Not visible",
  "countryOfOrigin": "Printed country of origin or Not visible",
  "manufacturerName": "Manufacturer/packer name & address if visible, else Not visible",
  "fssaiNumber": "14-digit FSSAI number if visible, else Not visible",
  "consumerCare": "Customer care phone/email if visible, else Not visible",
  "overallVerdict": "Compliant | Requires Verification | Potential Violation",
  "keyFindings": [
    { "id": "1", "text": "Specific factual observation from label", "type": "compliant | warning | info" }
  ],
  "nutritionFacts": {
    "servingSize": "Serving size if table visible",
    "calories": "kcal if visible",
    "totalSugars": "g if visible",
    "sodium": "mg if visible",
    "protein": "g if visible",
    "totalFat": "g if visible"
  },
  "declarationsCheck": {
    "mfgNamePresent": true,
    "netQtyStandard": true,
    "mrpTaxesInclusive": true,
    "consumerCarePresent": false,
    "originCountryPresent": false,
    "mfgDatePresent": false
  }
}
`;

function extractJsonObject(raw: string): GrokExtractionResponse {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice = firstBrace !== -1 && lastBrace > firstBrace
    ? candidate.slice(firstBrace, lastBrace + 1)
    : candidate;
  return JSON.parse(jsonSlice) as GrokExtractionResponse;
}

export async function analyzePackagingWithGrokVision(
  fileOrBlob: File | Blob,
  customImageUrl?: string
): Promise<Product> {
  const optimizedBlob = await resizeImageForInspection(fileOrBlob, 1024);
  const dataUrl = await blobToDataUrl(optimizedBlob);

  let parsedData: GrokExtractionResponse | null = null;
  let lastError: Error | null = null;
  let engineLabel = 'Groq Vision';

  // 1. Try secure Vercel serverless proxy (/api/vision) first (keeps GROQ_API_KEY secret!)
  const proxyResult = await callServerVisionProxy(dataUrl, GROK_METROLOGY_PROMPT);
  if (proxyResult?.content) {
    try {
      parsedData = extractJsonObject(proxyResult.content);
      engineLabel = proxyResult.engine;
    } catch {
      // Fall through to direct key if malformed JSON
    }
  }

  // 2. Fallback to direct client key if configured locally (.env or Settings)
  const apiKey = getGrokApiKey();
  if (!parsedData && apiKey) {
    const { baseUrl, models: visionModels, label } = detectProvider(apiKey);
    engineLabel = label;

    for (const model of visionModels) {
      try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.1,
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'image_url',
                    image_url: {
                      url: dataUrl,
                    },
                  },
                  {
                    type: 'text',
                    text: GROK_METROLOGY_PROMPT,
                  },
                ],
              },
            ],
          }),
        });

        if (!response.ok) {
          const errBody = await response.json().catch(() => null);
          const msg = errBody?.error?.message || errBody?.error || `HTTP ${response.status}`;
          const err = new Error(`Grok Vision (${response.status}): ${msg}`);
          if (response.status === 401 || response.status === 403) {
            throw err;
          }
          lastError = err;
          continue;
        }

        const payload = await response.json();
        const content = payload?.choices?.[0]?.message?.content;
        if (!content || typeof content !== 'string') {
          throw new Error('Vision returned an empty response.');
        }

        parsedData = extractJsonObject(content);
        if (parsedData?.name) {
          break;
        }
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (lastError.message.includes('401') || lastError.message.includes('403')) {
          throw lastError;
        }
      }
    }
  }

  if (!parsedData) {
    throw lastError || new Error('Vision extraction unavailable.');
  }

  const inspId = `INS-2026-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
  const prodName = parsedData.name?.trim() || 'Scanned Packaged Commodity';
  const brandName = parsedData.brand?.trim() || 'Detected Brand';
  const category = parsedData.category?.trim() || 'Packaged Goods';
  const mrpStr = parsedData.mrp?.trim() || 'Not visible on photographed side';
  const netQtyStr = parsedData.quantity?.trim() || 'Not visible on photographed side';
  const mfgName = parsedData.manufacturerName?.trim() || 'Not visible on photographed side';
  const origin = parsedData.countryOfOrigin?.trim() || 'Not visible';
  const mfgDate = parsedData.mfgDate?.trim() || 'Not visible';
  const expDate = parsedData.expDate?.trim() || 'Not visible';
  const barcode = parsedData.barcode?.trim() || 'Not visible';

  let usp = parsedData.unitSalePrice?.trim() || '';
  if (!usp) {
    const numPrice = parsedData.mrpValue || parseFloat(mrpStr.replace(/[^0-9.]/g, ''));
    const numQty = parsedData.quantityValue || parseFloat(netQtyStr.replace(/[^0-9.]/g, ''));
    const unitRaw = parsedData.quantityUnit?.toLowerCase() || (netQtyStr.toLowerCase().includes('ml') ? 'ml' : 'g');
    const baseQty = unitRaw === 'kg' || unitRaw === 'l' ? numQty * 1000 : numQty;
    const baseUnit = unitRaw === 'ml' || unitRaw === 'l' ? 'ml' : 'g';
    if (numPrice > 0 && baseQty > 0) {
      usp = `₹${((numPrice / baseQty) * 100).toFixed(2)} / 100${baseUnit}`;
    } else {
      usp = 'Requires MRP & Net Qty';
    }
  }

  const checks = parsedData.declarationsCheck || {};
  const declOk = checks.mfgNamePresent !== false && checks.mfgDatePresent !== false;
  const qtyOk = checks.netQtyStandard !== false && !netQtyStr.toLowerCase().includes('not visible');
  const mrpOk = checks.mrpTaxesInclusive !== false && !mrpStr.toLowerCase().includes('not visible');

  const declStatus: ModuleStatus = declOk ? 'Compliant' : 'Requires Verification';
  const qtyStatus: ModuleStatus = qtyOk ? 'Compliant' : 'Requires Verification';
  const mrpStatus: ModuleStatus = mrpOk ? 'Compliant' : 'Requires Verification';

  const finalVerdict: Verdict =
    parsedData.overallVerdict === 'Potential Violation'
      ? 'Potential Violation'
      : parsedData.overallVerdict === 'Requires Verification' || !declOk || !qtyOk || !mrpOk
      ? 'Requires Verification'
      : 'Compliant';

  const findings: KeyFinding[] =
    Array.isArray(parsedData.keyFindings) && parsedData.keyFindings.length > 0
      ? parsedData.keyFindings.map((f, i) => ({
          id: String(i + 1),
          text: f.text,
          type: f.type || 'info',
        }))
      : [
          {
            id: '1',
            text: `Identified "${prodName}" (${brandName}) directly from uploaded package image.`,
            type: 'info',
          },
          {
            id: '2',
            text: qtyOk
              ? `Net Quantity read as ${netQtyStr}.`
              : 'Net Quantity was not clearly visible on this face of the packet—scan back/side panel to verify.',
            type: qtyOk ? 'compliant' : 'warning',
          },
          {
            id: '3',
            text: mrpOk
              ? `MRP read as ${mrpStr} (Unit Sale Price: ${usp}).`
              : 'MRP statement was not clearly visible on this face—capture the price panel.',
            type: mrpOk ? 'compliant' : 'warning',
          },
        ];

  const modules: {
    declarations: DetailedModule;
    netQuantity: DetailedModule;
    mrpTax: DetailedModule;
    evidence: DetailedModule;
  } = {
    declarations: {
      title: 'Mandatory Declaration Check',
      icon: 'gavel',
      status: declStatus,
      statusType: declOk ? 'success' : 'warning',
      subtitle: 'Rule 6(1) Compliance (Metrology Rules 2011)',
      primaryFinding: declOk
        ? 'Manufacturer/packer details and date markings verified from label.'
        : 'Some Rule 6(1) declarations were not visible on this face—photograph the back panel as well.',
      details: [
        { label: 'Common or Generic Name', value: prodName },
        { label: 'Brand & Manufacturer', value: `${brandName} · ${mfgName}` },
        { label: 'Country of Origin', value: origin },
        { label: 'Mfg / Packing Date', value: mfgDate },
        { label: 'Best Before / Expiry', value: expDate },
        { label: 'Consumer Care Cell', value: parsedData.consumerCare || 'Not visible' },
        ...(parsedData.fssaiNumber && !parsedData.fssaiNumber.toLowerCase().includes('not visible')
          ? [{ label: 'FSSAI License No.', value: parsedData.fssaiNumber }]
          : []),
      ],
    },
    netQuantity: {
      title: 'Net Quantity Verification',
      icon: 'scale',
      status: qtyStatus,
      statusType: qtyOk ? 'success' : 'warning',
      subtitle: 'Rule 11 & Rule 6(1)(c) Verification',
      primaryFinding: qtyOk
        ? `Declared Net Quantity (${netQtyStr}) extracted from package.`
        : 'Net quantity could not be read cleanly from this angle.',
      details: [
        { label: 'Declared Net Quantity', value: netQtyStr },
        { label: 'Unit Sale Price (USP)', value: usp },
      ],
    },
    mrpTax: {
      title: 'Retail Price & Tax Declaration Check',
      icon: 'payments',
      status: mrpStatus,
      statusType: mrpOk ? 'success' : 'warning',
      subtitle: 'Rule 6(1)(e) & Rule 6(11) Compliance',
      primaryFinding: mrpOk
        ? `Printed MRP extracted as "${mrpStr}".`
        : 'MRP & tax statement not visible on this side of the package.',
      details: [
        { label: 'Maximum Retail Price (MRP)', value: mrpStr },
        { label: 'Unit Sale Price (USP)', value: usp },
      ],
    },
    evidence: {
      title: 'Statutory Rule & Forensic Evidence',
      icon: 'assignment',
      status: finalVerdict === 'Compliant' ? 'Verified' : 'Requires Verification',
      statusType: finalVerdict === 'Compliant' ? 'success' : 'warning',
      subtitle: 'Legal Metrology Act, 2009 & PCR Rules 2011',
      primaryFinding: `Extracted directly from uploaded packaging image via ${engineLabel}.`,
      details: [
        { label: 'Inspection Engine', value: engineLabel },
        { label: 'Inspection Reference', value: inspId },
      ],
    },
  };

  return {
    id: `scan-${Date.now()}`,
    inspectionId: inspId,
    name: prodName,
    subtitle: `${brandName} · ${category}`,
    category,
    barcode,
    mrp: mrpStr,
    unitSalePrice: usp,
    volume: netQtyStr,
    quantity: netQtyStr,
    mfgDate,
    expDate,
    countryOfOrigin: origin,
    manufacturerName: mfgName,
    inspectionDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    imageUrl: customImageUrl || '/images/fmcg_packaged_goods.jpg',
    imageAlt: prodName,
    overallVerdict: finalVerdict,
    overallSummary: {
      declarations: { status: declStatus, label: 'Mandatory Declarations', icon: 'gavel', type: declOk ? 'success' : 'warning' },
      netQuantity: { status: qtyStatus, label: 'Net Quantity Verification', icon: 'scale', type: qtyOk ? 'success' : 'warning' },
      mrpTax: { status: mrpStatus, label: 'MRP Tax Inclusion', icon: 'payments', type: mrpOk ? 'success' : 'warning' },
      evidence: {
        status: finalVerdict === 'Compliant' ? 'Verified' : 'Review',
        label: 'Rule Compliance Evidence',
        icon: 'assignment',
        type: finalVerdict === 'Compliant' ? 'success' : 'warning',
      },
    },
    keyFindings: findings,
    modules,
    nutritionFacts: parsedData.nutritionFacts?.calories
      ? {
          servingSize: parsedData.nutritionFacts.servingSize || 'Per 100g',
          calories: parsedData.nutritionFacts.calories,
          totalSugars: parsedData.nutritionFacts.totalSugars || '—',
          sodium: parsedData.nutritionFacts.sodium || '—',
          protein: parsedData.nutritionFacts.protein || '—',
          totalFat: parsedData.nutritionFacts.totalFat || '—',
        }
      : undefined,
  };
}
