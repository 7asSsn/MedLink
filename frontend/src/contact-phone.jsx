import React from 'react';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js/max';

const countryNames = new Intl.DisplayNames('en', { type: 'region' });
const countries = getCountries().map(code => ({
  code,
  name: countryNames.of(code),
  prefix: '+' + getCountryCallingCode(code),
})).sort((first, second) => first.name.localeCompare(second.name));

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
  const prefixId = name + '-prefix';
  const errorId = name + '-error';
  return <div className="contact-phone">
    <div className="workflow-field">
      <label htmlFor={name + '-country'}>Country</label>
      <select id={name + '-country'} value={country} onChange={event => onCountryChange(event.target.value)} autoComplete="country">
        {countries.map(({ code, name: label, prefix }) =>
          <option key={code} value={code}>{label} ({prefix})</option>)}
      </select>
    </div>
    <div className="workflow-field">
      <label htmlFor={name}>Phone number</label>
      <div className="contact-phone-input" data-invalid={error ? 'true' : undefined}>
        <span id={prefixId}>+{getCountryCallingCode(country)}</span>
        <input id={name} name={name} required type="tel" inputMode="tel" autoComplete="tel-national"
          value={value} onChange={event => onNumberChange(event.target.value)}
          placeholder="Enter phone number" aria-invalid={error ? true : undefined}
          aria-describedby={error ? prefixId + ' ' + errorId : prefixId}/>
      </div>
      {error && <p id={errorId} className="contact-phone-error" role="alert">Enter a valid phone number for {countryNames.of(country)}.</p>}
    </div>
  </div>;
}
