import React from 'react';
import { useT, getLanguage } from './i18n';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js/max';

const regionNames = {};
const namesFor = lang => regionNames[lang] ??= new Intl.DisplayNames(lang, { type: 'region' });
const countryCodes = getCountries();
// Country names follow the interface language; option values stay ISO codes. Sorted per language and cached.
const listCache = {};
function countriesFor(lang) {
  return listCache[lang] ??= countryCodes.map(code => ({
    code,
    name: namesFor(lang).of(code),
    prefix: '+' + getCountryCallingCode(code),
  })).sort((first, second) => first.name.localeCompare(second.name, lang));
}

const defaultPhoneCountry = 'EG';

export function contactPhoneDisplay(value = '', country) {
  const international = value.trimStart().startsWith('+') ? parsePhoneNumberFromString(value, { extract: false }) : null;
  const selected = country || international?.country || defaultPhoneCountry;
  return {
    country: selected,
    value: international?.country === selected && international.isValid() && !international.ext
      ? international.nationalNumber
      : value,
  };
}

export function normalizeContactPhone(value, country) {
  const number = parsePhoneNumberFromString(value ?? '', { defaultCountry: country, extract: false });
  if (!number || number.ext || !number.isValid()) return null;
  const matches = number.country ? number.country === country : number.getPossibleCountries().includes(country);
  return matches ? number.number : null;
}

export function ContactPhone({ name, country, value = '', onCountryChange, onNumberChange, error }) {
  const t = useT();
  const lang = getLanguage();
  const countries = countriesFor(lang);
  const prefixId = name + '-prefix';
  const errorId = name + '-error';
  return <div className="contact-phone">
    <div className="workflow-field">
      <label htmlFor={name + '-country'}>{t('Country')}</label>
      <select id={name + '-country'} value={country} onChange={event => onCountryChange(event.target.value)} autoComplete="country">
        {countries.map(({ code, name: label, prefix }) =>
          <option key={code} value={code}>{label} ({lang === 'ar' ? '\u200E' : ''}{prefix})</option>)}
      </select>
    </div>
    <div className="workflow-field">
      <label htmlFor={name}>{t('Phone number')}</label>
      <div className="contact-phone-input" dir="ltr" data-invalid={error ? 'true' : undefined}>
        <span id={prefixId}>+{getCountryCallingCode(country)}</span>
        <input id={name} name={name} required type="tel" inputMode="tel" autoComplete="tel-national"
          value={value} onChange={event => onNumberChange(event.target.value)}
          placeholder={t('Enter phone number')} aria-invalid={error ? true : undefined}
          aria-describedby={error ? prefixId + ' ' + errorId : prefixId}/>
      </div>
      {error && <p id={errorId} className="contact-phone-error" role="alert">{t('Enter a valid phone number for {country}.', { country: namesFor(lang).of(country) })}</p>}
    </div>
  </div>;
}
