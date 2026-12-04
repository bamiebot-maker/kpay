
import React, { useEffect, useRef, useState } from 'react';
import { Copy, Check } from 'lucide-react';

const CopyButton = ({
  value,
  children,
  className = '',
  title = 'Copy to clipboard',
  iconOnly = false,
}) => {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(timeoutRef.current);
  }, []);

  const fallbackCopy = (text) => {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';

  document.body.appendChild(textArea);

  try {
    textArea.select();

    const successful = document.execCommand('copy');

    if (!successful) {
      throw new Error('Clipboard copy failed');
    }
  } finally {
    document.body.removeChild(textArea);
  }
};
  const handleCopy = async () => {
    if (!value) return;

    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          fallbackCopy(value);
        }
      } else {
        fallbackCopy(value);
      }

      setCopied(true);
      clearTimeout(timeoutRef.current);

      timeoutRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error('Unable to copy to clipboard:', error);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!value}
      title={copied ? 'Copied' : title}
      aria-label={copied ? 'Copied' : title}
      className={className}
    >
      {children}

      {copied ? (
        <Check className="w-3.5 h-3.5 text-[#B9F046]" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}

     {(!iconOnly || copied) && (
  <span>{copied ? 'Copied' : 'Copy'}</span>
)}
    </button>
  );
};

export default CopyButton;
