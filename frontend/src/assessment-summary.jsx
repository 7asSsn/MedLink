import React, { useEffect, useState } from 'react';
import { useLanguage, useT } from './i18n';

// Home "AI Assessment" summary, laid out after the owner's reference score card (value + scale + explanation + chips/legend).
// The only metric shown is the saved Random Forest model score (0–100 %) with the owner-approved display bands from
// assessment-confidence.js (Low < 60, Medium 60–79.9, High >= 80). These are model-confidence bands, not clinical risk, so the scale
// uses a neutral blue gradient instead of a green-to-red risk palette. No new medical values are derived here.
const BANDS = [['Low', 0, 60], ['Medium', 60, 80], ['High', 80, 100]];

// Same formatting as the dashboard's percent() helper, split into parts so the % sign can sit smaller beside the number.
function PercentValue({ value }) {
  const language = useLanguage();
  const parts = new Intl.NumberFormat(language === 'ar' ? 'ar-EG' : 'en', { style: 'percent', maximumFractionDigits: 1 }).formatToParts(value / 100);
  return parts.map((part, index) => part.type === 'percentSign'
    ? <span key={index} className="assessment-value-unit">{part.value}</span> : <React.Fragment key={index}>{part.value}</React.Fragment>);
}

export function AssessmentSummary({ latest, confidence, percent }) {
  const t = useT();
  // Start the marker at 0 and move it to the value after the first paint, so it glides in and later glides between values.
  const [position, setPosition] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPosition(confidence?.percent ?? 0));
    return () => cancelAnimationFrame(frame);
  }, [confidence?.percent]);
  const pattern = latest ? (latest.disease_pattern ? t('Disease-present pattern') : t('Disease-absent pattern')) : null;

  return <>
    <div className="assessment-summary-copy">
      <h2 id="home-assessment">{t('AI Assessment')}</h2>
      <p>{t('Heart disease pattern (Random Forest)')}</p>
      <span className="assessment-summary-badge">{t('Experimental')}</span>
    </div>

    <div className="assessment-panel assessment-score-panel" data-band={confidence?.label.toLowerCase() ?? 'none'}>
      <div className="assessment-reading">
        <p className="assessment-value">
          <bdi className="assessment-value-number">{confidence ? <PercentValue value={confidence.percent}/> : '—'}</bdi>
          <span className="assessment-value-divider" aria-hidden="true">/</span>
          <span className="assessment-value-caption">{t('Model score')}</span>
        </p>
        <strong className="assessment-badge">{confidence ? t(`${confidence.label} model confidence`) : latest ? t('Research result saved') : t('Not assessed yet')}</strong>
      </div>

      <div className="assessment-scale" aria-hidden="true">
        <div className="assessment-scale-track">
          {BANDS.slice(1).map(([band, start]) => <i key={band} className="assessment-scale-tick" style={{ insetInlineStart: `${start}%` }}/>)}
          {confidence && <span className="assessment-scale-marker" style={{ insetInlineStart: `${position}%` }}/>}
        </div>
        <div className="assessment-scale-ends"><bdi>{percent(0)}</bdi><bdi>{percent(100)}</bdi></div>
      </div>

      <h3 className="assessment-panel-title">
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 13V10M6.5 13V7M10 13V4.5M13.5 13V2.5"/></svg>
        {t('About this score')}
      </h3>
      <p className="assessment-explanation">
        {confidence ? t('This research score is not a diagnosis or your personal chance of heart disease.')
          : latest ? t('Model score unavailable') : t('0% assessment progress')}
      </p>
      {latest && <p className="assessment-summary-notice">{t('Informational assessment only. This is not a diagnosis.')}</p>}
    </div>

    <div className="assessment-panel assessment-details-panel">
      <div className="assessment-details-head">
        <h3 className="assessment-panel-title">
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6"/><path d="M8 7.2v4M8 4.9h.01"/></svg>
          {t('Result details')}
        </h3>
        <div className="assessment-legend-wrap">
          <span className="assessment-legend-caption" id="assessment-legend-caption">{t('Model confidence')}</span>
          <ul className="assessment-legend" aria-labelledby="assessment-legend-caption">
            {BANDS.map(([band]) => <li key={band} data-band={band.toLowerCase()}>{t(band)}</li>)}
          </ul>
        </div>
      </div>
      <ul className="assessment-chips">
        {pattern ? <>
          <li>{pattern}</li>
          <li>{t('Research result')}</li>
        </> : null}
        <li><bdi dir="ltr">Random Forest</bdi></li>
      </ul>
    </div>
  </>;
}
