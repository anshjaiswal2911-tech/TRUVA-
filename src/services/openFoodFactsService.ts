import { Product, DetailedModule, KeyFinding, Verdict, ModuleStatus } from '../types';

export interface OpenFoodFactsLookupResult {
  found: boolean;
  product?: Product;
  rawProduct?: any;
}

/**
 * Detects an EAN/UPC barcode directly from an image Blob using the browser's
 * native BarcodeDetector API (available on Chrome, Edge, Android WebView — 100% free).
 */
export async function detectBarcodeFromImage(blob: Blob): Promise<string | null> {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
    return null;
  }
  try {
    const Detector = (window as any).BarcodeDetector;
    const detector = new Detector({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
    });
    const bitmap = await createImageBitmap(blob);
    const barcodes = await detector.detect(bitmap);
    bitmap.close?.();
    if (Array.isArray(barcodes) && barcodes.length > 0 && barcodes[0]?.rawValue) {
      return String(barcodes[0].rawValue).trim();
    }
  } catch {
    // Browser may not support bitmap format or BarcodeDetector; ignore gracefully
  }
  return null;
}

/**
 * Fetches real product data from the free, public, CORS-enabled Open Food Facts API.
 * No API key or billing required.
 */
export async function fetchOpenFoodFactsByBarcode(
  barcode: string,
  customImageUrl?: string
): Promise<OpenFoodFactsLookupResult> {
  const cleanCode = barcode.replace(/\D/g, '');
  if (cleanCode.length < 8 || cleanCode.length > 14) {
    return { found: false };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${cleanCode}.json`,
      { method: 'GET', signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!res.ok) return { found: false };
    const data = await res.json().catch(() => null);
    if (!data || data.status !== 1 || !data.product) {
      return { found: false };
    }

    const p = data.product;
    const prodName = p.product_name || p.product_name_en || p.generic_name || `Product ${cleanCode}`;
    const brand = p.brands ? String(p.brands).split(',')[0].trim() : 'Packaged Brand';
    const category =
      p.categories_tags?.[0]?.replace(/^en:/, '').replace(/-/g, ' ') ||
      p.categories?.split(',')[0]?.trim() ||
      'Packaged Commodity';
    const qty = p.quantity || (p.product_quantity && p.product_quantity_unit ? `${p.product_quantity} ${p.product_quantity_unit}` : 'Not listed in database');
    const origin = p.countries || p.origins || 'Check package label';
    const mfg = p.manufacturing_places || brand;
    const ingredientsList = p.ingredients_text
      ? String(p.ingredients_text)
          .split(/[,;]/)
          .map((s: string) => s.trim())
          .filter(Boolean)
          .slice(0, 8)
      : undefined;

    const nutriments = p.nutriments || {};
    const kcal = nutriments['energy-kcal_100g'] ?? nutriments['energy-kcal'];
    const sugars = nutriments.sugars_100g;
    const sodium = nutriments.sodium_100g;
    const protein = nutriments.proteins_100g;
    const fat = nutriments.fat_100g;

    const hasQty = Boolean(p.quantity || p.product_quantity);
    const hasBrand = Boolean(p.brands);
    const hasOrigin = Boolean(p.countries || p.origins);

    const declStatus: ModuleStatus = hasBrand ? 'Compliant' : 'Requires Verification';
    const qtyStatus: ModuleStatus = hasQty ? 'Compliant' : 'Requires Verification';
    const mrpStatus: ModuleStatus = 'Requires Verification'; // Open Food Facts does not store Indian MRP
    const overallVerdict: Verdict = hasBrand && hasQty ? 'Requires Verification' : 'Requires Verification';

    const inspId = `INS-OFF-${cleanCode.slice(-5)}`;
    const imageUrl = customImageUrl || p.image_front_url || p.image_url || '/images/fmcg_packaged_goods.jpg';

    const findings: KeyFinding[] = [
      {
        id: '1',
        text: `Verified barcode ${cleanCode} via Open Food Facts public registry: "${prodName}" by ${brand}.`,
        type: 'compliant',
      },
      {
        id: '2',
        text: hasQty
          ? `Registered Net Quantity: ${qty}. Verify printed font size matches physical pack.`
          : 'Net quantity not listed in public registry—check printed label on packet.',
        type: hasQty ? 'compliant' : 'info',
      },
      {
        id: '3',
        text: 'MRP (Inclusive of all taxes) & Mfg/Expiry dates vary by batch—verify directly on packet stamp.',
        type: 'info',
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
        statusType: hasBrand ? 'success' : 'warning',
        subtitle: 'Rule 6(1) & Public Product Registry',
        primaryFinding: `Product identified as "${prodName}" (${brand}). Verify batch date and packer address on physical label.`,
        details: [
          { label: 'Commodity Name', value: prodName },
          { label: 'Brand / Maker', value: mfg },
          { label: 'Country / Markets', value: origin },
          { label: 'Barcode (EAN)', value: cleanCode },
        ],
      },
      netQuantity: {
        title: 'Net Quantity Verification',
        icon: 'scale',
        status: qtyStatus,
        statusType: hasQty ? 'success' : 'warning',
        subtitle: 'Rule 11 Metric Check',
        primaryFinding: hasQty
          ? `Database lists Net Quantity as ${qty}.`
          : 'Quantity missing from registry—verify on physical package.',
        details: [
          { label: 'Net Quantity', value: qty },
          { label: 'Category', value: category },
        ],
      },
      mrpTax: {
        title: 'Retail Price & Tax Check',
        icon: 'payments',
        status: mrpStatus,
        statusType: 'info',
        subtitle: 'Rule 6(1)(e) Batch Verification',
        primaryFinding: 'Printed MRP & batch date must be verified on the physical packet (varies by state/batch).',
        details: [
          { label: 'Maximum Retail Price (MRP)', value: 'Verify on physical pack' },
          { label: 'Tax Statement', value: 'Must state (Incl. of all taxes)' },
        ],
      },
      evidence: {
        title: 'Verification Source',
        icon: 'assignment',
        status: 'Verified',
        statusType: 'success',
        subtitle: 'Open Food Facts + Legal Metrology Rules 2011',
        primaryFinding: 'Matched barcode against Open Food Facts free public database.',
        details: [
          { label: 'Source', value: 'Open Food Facts Public API (Free)' },
          { label: 'Barcode', value: cleanCode },
        ],
      },
    };

    const product: Product = {
      id: `off-${cleanCode}-${Date.now()}`,
      inspectionId: inspId,
      name: prodName,
      subtitle: `${brand} · ${category}`,
      category,
      barcode: cleanCode,
      mrp: 'Verify on physical pack',
      volume: qty,
      quantity: qty,
      mfgDate: 'Check batch stamp on pack',
      expDate: 'Check Best Before on pack',
      countryOfOrigin: origin,
      manufacturerName: mfg,
      inspectionDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      imageUrl,
      imageAlt: prodName,
      overallVerdict,
      overallSummary: {
        declarations: { status: declStatus, label: 'Declarations', icon: 'gavel', type: hasBrand ? 'success' : 'warning' },
        netQuantity: { status: qtyStatus, label: 'Net Quantity', icon: 'scale', type: hasQty ? 'success' : 'warning' },
        mrpTax: { status: mrpStatus, label: 'Batch MRP', icon: 'payments', type: 'info' },
        evidence: { status: 'Verified', label: 'Registry Match', icon: 'assignment', type: 'success' },
      },
      keyFindings: findings,
      modules,
      primaryIngredients: ingredientsList,
      nutritionFacts:
        kcal !== undefined
          ? {
              servingSize: 'Per 100g / 100ml',
              calories: `${Math.round(Number(kcal))} kcal`,
              totalSugars: sugars !== undefined ? `${Number(sugars).toFixed(1)}g` : '—',
              sodium: sodium !== undefined ? `${Math.round(Number(sodium) * 1000)}mg` : '—',
              protein: protein !== undefined ? `${Number(protein).toFixed(1)}g` : '—',
              totalFat: fat !== undefined ? `${Number(fat).toFixed(1)}g` : '—',
            }
          : undefined,
    };

    return { found: true, product, rawProduct: p };
  } catch {
    clearTimeout(timeout);
    return { found: false };
  }
}
