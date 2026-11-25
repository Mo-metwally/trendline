const { translateSystemMessage } = require('../utils/messageTranslator');

/**
 * Localization Middleware
 * Detects visitor website language preference from explicit query (?lang=ar|en),
 * request body locale, custom X-App-Locale header, or trendline_lang cookie.
 * Automatically localizes both model fields (`res.localize`) and API `message`/`error` strings!
 */
const localizationMiddleware = (req, res, next) => {
  let locale = 'ar';

  const headerLocale = req.headers['x-app-locale'] || req.headers['x-site-lang'];
  let cookieLocale = null;
  if (req.headers.cookie) {
    const match = req.headers.cookie.match(/(?:^|;\s*)trendline_lang=(ar|en)(?:;|$)/);
    if (match) cookieLocale = match[1];
  }

  if (req.query && (req.query.lang === 'ar' || req.query.lang === 'en')) {
    locale = req.query.lang;
  } else if (req.body && (req.body.locale === 'ar' || req.body.locale === 'en')) {
    locale = req.body.locale;
  } else if (headerLocale === 'ar' || headerLocale === 'en') {
    locale = headerLocale;
  } else if (cookieLocale === 'ar' || cookieLocale === 'en') {
    locale = cookieLocale;
  }

  req.locale = locale;

  // Wrap res.json so every error/warning/status `message` matches the active website language
  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (body && typeof body === 'object') {
      if (typeof body.message === 'string') {
        body.message = translateSystemMessage(body.message, req.locale);
      }
      if (typeof body.error === 'string') {
        body.error = translateSystemMessage(body.error, req.locale);
      }
    }
    return origJson(body);
  };

  /**
   * Helper function to project bilingual models for guest storefront
   */
  res.localize = (item) => {
    if (!item) return item;

    if (Array.isArray(item)) {
      return item.map((i) => res.localize(i));
    }

    const plain = typeof item.toJSON === 'function' ? item.toJSON() : { ...item };

    const isEn = locale === 'en';
    if (plain.name_ar !== undefined) plain.name = isEn ? plain.name_en || plain.name_ar : plain.name_ar;
    if (plain.description_ar !== undefined) {
      plain.description = isEn ? plain.description_en || plain.description_ar : plain.description_ar;
    }
    if (plain.short_desc_ar !== undefined) {
      plain.short_desc = isEn ? plain.short_desc_en || plain.short_desc_ar : plain.short_desc_ar;
    }
    if (plain.title_ar !== undefined) plain.title = isEn ? plain.title_en || plain.title_ar : plain.title_ar;
    if (plain.subtitle_ar !== undefined) {
      plain.subtitle = isEn ? plain.subtitle_en || plain.subtitle_ar : plain.subtitle_ar;
    }
    if (plain.badge_text_ar !== undefined) {
      plain.badge_text = isEn ? plain.badge_text_en || plain.badge_text_ar : plain.badge_text_ar;
    }
    if (plain.button_text_ar !== undefined) {
      plain.button_text = isEn ? plain.button_text_en || plain.button_text_ar : plain.button_text_ar;
    }
    if (plain.governorate_ar !== undefined) {
      plain.governorate = isEn ? plain.governorate_en : plain.governorate_ar;
    }
    if (plain.estimated_days_ar !== undefined) {
      plain.estimated_days = isEn ? plain.estimated_days_en : plain.estimated_days_ar;
    }

    return plain;
  };

  next();
};

module.exports = localizationMiddleware;
