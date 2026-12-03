class CSSNumberFormat {
  format(value: number) {
    return value.toFixed(6).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  }
}

// LinkeDOM 在加载时创建 en-US、无分组、至多六位小数的 CSS 数字格式器。
export const miniGameIntl = typeof globalThis.Intl?.NumberFormat === 'function'
  ? globalThis.Intl
  : { NumberFormat: CSSNumberFormat };
