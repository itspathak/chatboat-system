import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import { BadRequestError } from '../../utils/errors';

export const ALLOWED_DOCUMENT_TYPES = {
  'application/pdf': ['pdf'],
  'text/plain': ['txt'],
  'text/csv': ['csv'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/msword': ['doc'],
} as const;

function parseCsv(input: string): string {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = rows[0] ?? [];
  return rows
    .slice(1)
    .map((cells, index) => `${index + 1}. ${headers.map((h, i) => `${h || `Column ${i + 1}`}: ${cells[i] ?? ''}`).join('; ')}`)
    .join('\n');
}

export async function extractDocumentText(
  buffer: Buffer,
  mimeType: string,
  filename: string,
): Promise<string> {
  const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
  const extension = filename.toLowerCase().split('.').pop() ?? '';
  const allowed = ALLOWED_DOCUMENT_TYPES[cleanMime as keyof typeof ALLOWED_DOCUMENT_TYPES];
  if (!allowed || !allowed.includes(extension as never)) {
    throw new BadRequestError(`Unsupported document type: ${extension || cleanMime}`);
  }

  let text = '';
  try {
    if (cleanMime === 'application/pdf') {
      text = (await pdf(buffer)).text;
    } else if (cleanMime.includes('wordprocessingml') || cleanMime === 'application/msword') {
      text = (await mammoth.extractRawText({ buffer })).value;
    } else if (cleanMime === 'text/csv') {
      text = parseCsv(buffer.toString('utf8'));
    } else {
      text = buffer.toString('utf8');
    }
  } catch (error) {
    throw new BadRequestError(`Could not extract text from document: ${error instanceof Error ? error.message : 'unknown error'}`);
  }

  text = text.replace(/\u0000/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < 10) throw new BadRequestError('Document contains no readable text');
  return text;
}

export function extractHtmlText(html: string): { title: string; description: string; text: string; siteName: string; languages: string[]; facts: string[]; offerings: string[]; organizationType: string } {
  const cheerio = require('cheerio') as typeof import('cheerio');
  const $ = cheerio.load(html);
  const facts: string[] = [];
  const offerings = new Set<string>();
  let organizationName = '';
  let organizationType = '';
  const fact = (label: string, value: unknown) => {
    if (typeof value !== 'string' && typeof value !== 'number') return;
    const clean = String(value).replace(/\s+/g, ' ').trim().slice(0, 500);
    return clean ? label + ': ' + clean : undefined;
  };
  const visit = (node: unknown, depth = 0, subject?: string): void => {
    if (!node || typeof node !== 'object' || depth > 8 || facts.length >= 80) return;
    if (Array.isArray(node)) {
      node.slice(0, 50).forEach((item) => visit(item, depth + 1, subject));
      return;
    }
    const data = node as Record<string, unknown>;
    const types = [data['@type']].flat().filter((type): type is string => typeof type === 'string');
    const name = typeof data.name === 'string' ? data.name.replace(/\s+/g, ' ').slice(0, 180).trim() : undefined;
    if (!organizationName && name) {
      const organization = types.find((type) => /^(Organization|LocalBusiness|MedicalOrganization|Hospital|MedicalClinic|Restaurant|Hotel|Store|ProfessionalService|AutoRepair|RealEstateAgent|EducationalOrganization|Corporation|Dentist)$/.test(type));
      if (organization) {
        organizationName = name;
        organizationType = organization;
      }
    }
    if (name && offerings.size < 12 && types.some((type) => type === 'Service' || type === 'Product')) {
      offerings.add(name);
    }
    if (!types.some((type) => /^(WebSite|WebPage|BreadcrumbList|ListItem|Person)$/.test(type))) {
      const fields = {
        name: 'Name', description: 'Description', telephone: 'Phone', email: 'Email',
        streetAddress: 'Street address', addressLocality: 'City', addressRegion: 'Region',
        postalCode: 'Postal code', addressCountry: 'Country', openingHours: 'Opening hours',
        opens: 'Opens', closes: 'Closes', dayOfWeek: 'Day of week', priceRange: 'Price range', serviceType: 'Service',
        text: 'Text', returnPolicyCategory: 'Return policy', merchantReturnDays: 'Return period in days',
      };
      const details = Object.entries(fields).flatMap(([field, label]) =>
        [data[field]].flat().slice(0, 10).map((value) => fact(label, value)).filter(Boolean),
      );
      if ((typeof data.price === 'number' || typeof data.price === 'string') &&
          typeof data.priceCurrency === 'string' && /^[A-Z]{3}$/.test(data.priceCurrency)) {
        details.push(fact('Price', String(data.price) + ' ' + data.priceCurrency));
      }
      if (details.length) {
        facts.push([!name && subject ? 'For ' + subject : undefined, ...details]
          .filter(Boolean).join('; ').slice(0, 1800));
      }
    }
    for (const key of ['@graph', 'publisher', 'mainEntity', 'acceptedAnswer', 'address', 'openingHoursSpecification', 'offers', 'itemOffered', 'hasOfferCatalog', 'itemListElement', 'hasMerchantReturnPolicy', 'department', 'contactPoint']) {
      visit(data[key], depth + 1, name || subject);
    }
  };
  $('script[type="application/ld+json"]').slice(0, 25).each((_index, element) => {
    const raw = $(element).text();
    if (raw.length > 150_000) return;
    try {
      visit(JSON.parse(raw));
    } catch {
      // Invalid structured data does not prevent indexing visible page content.
    }
  });
  const siteName = ($('meta[property="og:site_name"]').attr('content') || organizationName).replace(/\s+/g, ' ').trim().slice(0, 191);
  const languages = [...new Set([
    $('html').attr('lang'),
    ...$('link[rel="alternate"][hreflang]').slice(0, 20).map((_index, element) => $(element).attr('hreflang')).get(),
  ].filter((value): value is string => Boolean(value && /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(value) && value !== 'x-default')))];
  $('script, style, nav, noscript, svg, iframe, form, button').remove();
  $('[aria-hidden="true"]').remove();
  const title = $('title').first().text().trim();
  const description =
    $('meta[name="description"]').attr('content')?.trim() ??
    $('meta[property="og:description"]').attr('content')?.trim() ??
    '';
  $('h1,h2,h3,h4,h5,h6,p,li,br,div,section,address,tr,dd,dt').each((_index, element) => {
    $(element).before('\n').after('\n');
  });
  const text = $('body').text().split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return { title, description, text, siteName, languages, facts: [...new Set(facts)], offerings: [...offerings], organizationType };
}
