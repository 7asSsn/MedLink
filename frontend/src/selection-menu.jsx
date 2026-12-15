import React, { useEffect, useId, useRef, useState } from 'react';
import { appPath } from './paths';
import { useT } from './i18n';

export function SelectionMenu({ label, placeholder, value, options, onChange }) {
  const t = useT();
  const id = useId();
  const listId = id + '-list';
  const trigger = useRef(null);
  const container = useRef(null);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [invalid, setInvalid] = useState(false);
  const selected = options.findIndex(option => option.value === value);

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  function show(last = false) {
    setHighlighted(selected >= 0 ? selected : last ? options.length - 1 : 0);
    setOpen(true);
  }

  function choose(index) {
    onChange(options[index].value);
    setInvalid(false);
    setOpen(false);
    trigger.current?.focus();
  }

  function handleKey(event) {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!open) show(event.key === 'ArrowUp');
        else setHighlighted(current => Math.max(0, Math.min(options.length - 1, current + (event.key === 'ArrowUp' ? -1 : 1))));
        break;
      case 'Home':
      case 'End':
        if (!open) return;
        event.preventDefault();
        setHighlighted(event.key === 'End' ? options.length - 1 : 0);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (open && highlighted >= 0) choose(highlighted);
        else show();
        break;
      case 'Escape':
        if (!open) return;
        event.preventDefault();
        setOpen(false);
        break;
      default:
        break;
    }
  }

  return <div className="workflow-field selection-menu" ref={container}>
    <span id={id + '-label'}>{t(label)}</span>
    <button ref={trigger} type="button" className="selection-trigger" role="combobox"
      aria-labelledby={id + '-label'} aria-expanded={open} aria-controls={listId}
      aria-haspopup="listbox" aria-required="true" aria-invalid={invalid || undefined}
      aria-describedby={invalid ? id + '-error' : undefined}
      aria-activedescendant={open && highlighted >= 0 ? listId + '-' + highlighted : undefined}
      onClick={() => open ? setOpen(false) : show()} onKeyDown={handleKey} onBlur={() => setOpen(false)}>
      <span>{t(options[selected]?.label ?? placeholder)}</span>
      <img src={appPath('/design/home-ChevronDown.svg')} alt=""/>
    </button>
    <input type="text" className="selection-validation" required value={value ?? ''}
      tabIndex={-1} aria-hidden="true" onChange={() => {}} onInvalid={event => {
        event.preventDefault();
        setInvalid(true);
        trigger.current?.focus();
      }}/>
    <div className="selection-panel" hidden={!open}>
      <p>{t(placeholder)}</p>
      <ul role="listbox" id={listId} aria-labelledby={id + '-label'} onMouseDown={event => event.preventDefault()}>
        {options.map((option, index) => <li key={option.value} id={listId + '-' + index} role="option"
          aria-selected={index === selected} data-active={index === highlighted || undefined}
          onMouseMove={() => setHighlighted(index)} onClick={() => choose(index)}>
          {index === selected && <svg className="selection-check" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8l4 4 8-8"/></svg>}{t(option.label)}
        </li>)}
      </ul>
    </div>
    {invalid && <p id={id + '-error'} className="selection-error" role="alert">{t('Select an allergy type.')}</p>}
  </div>;
}
